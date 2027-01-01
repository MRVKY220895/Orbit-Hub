import React, { useMemo, useState } from 'react';
import { orbitConfirm } from '../../../shell/ConfirmDialog';
import { Plus, Archive, RotateCcw, Palette, Search, Trash2, GitMerge, X } from 'lucide-react';
import { formatINR, inferCategoryKind } from '../store';
import { getCategoryIcon } from '../icons';
import type { CategoryKind, CustomIconConfig, Transaction } from '../types';

interface CategoriesViewProps {
  transactions: Transaction[];
  allCategories: string[];
  archivedCategories: string[];
  subCategoriesMap?: Record<string, string[]>;
  categoryKinds?: Record<string, CategoryKind>;
  customCategoryIcons?: Record<string, CustomIconConfig>;
  onAddCategory: (name: string) => void;
  onAddSubCategory?: (parent: string, subName: string) => void;
  onRemoveSubCategory?: (parent: string, subName: string) => void;
  onArchiveCategory: (name: string) => void;
  onRestoreCategory: (name: string) => void;
  onDeleteArchivedCategory: (name: string) => void;
  onMergeCategories: (source: string, target: string) => void;
  onMergeSubCategories?: (sourceCat: string, sourceSub: string, targetCat: string, targetSub: string) => void;
  onSetCategoryKind: (category: string, kind: CategoryKind) => void;
  onCustomizeIcon: (name: string) => void;
  onOpenCategoryLedger: (name: string) => void;
}

const KIND_CYCLE: CategoryKind[] = ['need', 'want', 'savings'];
const KIND_BADGE: Record<CategoryKind, { label: string; cls: string }> = {
  need: { label: 'Need', cls: 'bg-sky-500/15 text-sky-300' },
  want: { label: 'Want', cls: 'bg-amber-500/15 text-amber-300' },
  savings: { label: 'Save/Debt', cls: 'bg-emerald-500/15 text-emerald-300' },
};

export const CategoriesView: React.FC<CategoriesViewProps> = ({
  transactions,
  allCategories,
  archivedCategories,
  subCategoriesMap = {},
  categoryKinds,
  customCategoryIcons,
  onAddCategory,
  onAddSubCategory,
  onRemoveSubCategory,
  onArchiveCategory,
  onRestoreCategory,
  onDeleteArchivedCategory,
  onMergeCategories,
  onMergeSubCategories,
  onSetCategoryKind,
  onCustomizeIcon,
  onOpenCategoryLedger,
}) => {
  const [newName, setNewName] = useState('');
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [showMerge, setShowMerge] = useState(false);
  const [mergeSource, setMergeSource] = useState(allCategories[0] || '');
  const [mergeTarget, setMergeTarget] = useState(allCategories[1] || allCategories[0] || '');
  const [showMergeSub, setShowMergeSub] = useState(false);
  const [subSrcCat, setSubSrcCat] = useState('');
  const [subSrcName, setSubSrcName] = useState('');
  const [subTgtCat, setSubTgtCat] = useState('');
  const [subTgtName, setSubTgtName] = useState('');
  const [addingSubFor, setAddingSubFor] = useState<string | null>(null);
  const [newSubInput, setNewSubInput] = useState('');

  const archivedSet = useMemo(() => new Set(archivedCategories), [archivedCategories]);

  const statsMap = useMemo(() => {
    const map = new Map<string, { count: number; total: number; type: 'income' | 'expense' }>();
    for (const t of transactions) {
      if (t.type === 'transfer') continue;
      const prev = map.get(t.category) || { count: 0, total: 0, type: t.type };
      prev.count += 1;
      prev.total += t.amount;
      map.set(t.category, prev);
    }
    return map;
  }, [transactions]);

  const activeList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allCategories
      .filter((c) => !archivedSet.has(c))
      .filter((c) => {
        if (groupFilter === 'all') return true;
        const inferredType =
          statsMap.get(c)?.type ||
          (c.toLowerCase().includes('salary') || c.toLowerCase().includes('refund') ? 'income' : 'expense');
        return inferredType === groupFilter;
      })
      .filter((c) => !q || c.toLowerCase().includes(q))
      .sort((a, b) => (statsMap.get(b)?.count || 0) - (statsMap.get(a)?.count || 0));
  }, [allCategories, archivedSet, search, statsMap, groupFilter]);

  const archivedList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return archivedCategories.filter((c) => !q || c.toLowerCase().includes(q));
  }, [archivedCategories, search]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onAddCategory(trimmed);
    setNewName('');
  };

  const catsWithSubs = useMemo(
    () => allCategories.filter((c) => (subCategoriesMap[c] || []).length > 0),
    [allCategories, subCategoriesMap]
  );

  const openMergeSub = () => {
    setShowMerge(false);
    setShowMergeSub((prev) => {
      const next = !prev;
      if (next && !subSrcCat && catsWithSubs.length > 0) {
        const c0 = catsWithSubs[0];
        setSubSrcCat(c0);
        setSubSrcName((subCategoriesMap[c0] || [])[0] || '');
        setSubTgtCat(c0);
        setSubTgtName((subCategoriesMap[c0] || [])[1] || (subCategoriesMap[c0] || [])[0] || '');
      }
      return next;
    });
  };

  const handleMergeSubSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onMergeSubCategories || !subSrcCat || !subSrcName || !subTgtCat || !subTgtName.trim()) return;
    if (subSrcCat === subTgtCat && subSrcName === subTgtName.trim()) return;
    if (
      await orbitConfirm({
        title: 'Merge Sub-Categories',
        message: `Merge all transactions, recurring bills, and payday buckets from "${subSrcCat} › ${subSrcName}" into "${subTgtCat} › ${subTgtName.trim()}"? Account balances remain 100% unchanged.`,
        confirmLabel: 'Merge Sub-Category',
        tone: 'primary',
      })
    ) {
      onMergeSubCategories(subSrcCat, subSrcName, subTgtCat, subTgtName.trim());
      setShowMergeSub(false);
      setSubSrcCat('');
      setSubSrcName('');
    }
  };

  const handleMergeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mergeSource || !mergeTarget || mergeSource === mergeTarget) return;
    if (
      await orbitConfirm({
        title: 'Merge Categories',
        message: `Merge all transactions from "${mergeSource}" into "${mergeTarget}"? Account balances will remain 100% unchanged.`,
        confirmLabel: 'Merge',
        tone: 'primary',
      })
    ) {
      onMergeCategories(mergeSource, mergeTarget);
      setShowMerge(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white tracking-tight">Categories</h2>
          <p className="text-xs text-slate-400">
            {activeList.length} active · {archivedCategories.length} archived · Click Need/Want/Save pill to classify for 50/30/20 analytics
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-orbit-card border border-white/8">
            {(['all', 'expense', 'income'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroupFilter(g)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize transition ${
                  groupFilter === g ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white'
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setShowMergeSub(false);
              setShowMerge((v) => !v);
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-orbit-card border border-white/10 hover:border-indigo-500/40 text-xs font-medium text-indigo-300 transition cursor-pointer"
          >
            <GitMerge className="w-3.5 h-3.5" /> Merge Categories
          </button>

          {onMergeSubCategories && catsWithSubs.length > 0 && (
            <button
              type="button"
              onClick={openMergeSub}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-orbit-card border border-white/10 hover:border-emerald-500/40 text-xs font-medium text-emerald-300 transition cursor-pointer"
            >
              <GitMerge className="w-3.5 h-3.5" /> Merge Sub-Categories
            </button>
          )}

          <div className="relative w-full sm:w-52">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search categories..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-orbit-card border border-white/8 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Merge Categories Tool */}
      {showMerge && (
        <form
          onSubmit={handleMergeSubmit}
          className="rounded-2xl bg-orbit-card border border-indigo-500/35 p-4 flex flex-wrap items-end gap-3"
        >
          <div className="flex-1 min-w-[180px]">
            <label className="block text-[11px] text-slate-400 mb-1">Merge From (Source)</label>
            <select
              value={mergeSource}
              onChange={(e) => setMergeSource(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
            >
              {allCategories.map((c) => (
                <option key={c} value={c} className="bg-orbit-card">{c}</option>
              ))}
            </select>
          </div>
          <div className="flex-1 min-w-[180px]">
            <label className="block text-[11px] text-slate-400 mb-1">Into (Target)</label>
            <select
              value={mergeTarget}
              onChange={(e) => setMergeTarget(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
            >
              {allCategories.map((c) => (
                <option key={c} value={c} className="bg-orbit-card">{c}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              disabled={!mergeSource || !mergeTarget || mergeSource === mergeTarget}
              className="px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 text-xs font-semibold text-white h-[34px]"
            >
              Merge Now
            </button>
            <button
              type="button"
              onClick={() => setShowMerge(false)}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white h-[34px]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}

      {/* Merge Sub-Categories Tool (within same or across different parent categories) */}
      {showMergeSub && (
        <form
          onSubmit={handleMergeSubSubmit}
          className="rounded-2xl bg-orbit-card border border-emerald-500/35 p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <GitMerge className="w-3.5 h-3.5 text-emerald-400" />
              Merge Sub-Categories (Same or Different Parent Category)
            </div>
            <button
              type="button"
              onClick={() => setShowMergeSub(false)}
              className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                From Category
              </label>
              <select
                aria-label="Merge from parent category"
                value={subSrcCat}
                onChange={(e) => {
                  const cat = e.target.value;
                  setSubSrcCat(cat);
                  setSubSrcName((subCategoriesMap[cat] || [])[0] || '');
                }}
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
              >
                {catsWithSubs.map((c) => (
                  <option key={c} value={c} className="bg-orbit-card">{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                From Sub-Category
              </label>
              <select
                aria-label="Merge from sub-category"
                value={subSrcName}
                onChange={(e) => setSubSrcName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
              >
                {(subCategoriesMap[subSrcCat] || []).map((s) => (
                  <option key={s} value={s} className="bg-orbit-card">{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-emerald-400 mb-1">
                Into Category
              </label>
              <select
                aria-label="Merge into parent category"
                value={subTgtCat}
                onChange={(e) => {
                  const cat = e.target.value;
                  setSubTgtCat(cat);
                  setSubTgtName((subCategoriesMap[cat] || [])[0] || '');
                }}
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
              >
                {allCategories.map((c) => (
                  <option key={c} value={c} className="bg-orbit-card">{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-emerald-400 mb-1">
                Into Sub-Category
              </label>
              <input
                type="text"
                list="target-sub-options"
                aria-label="Merge into sub-category"
                placeholder="Pick or type name..."
                value={subTgtName}
                onChange={(e) => setSubTgtName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
              />
              <datalist id="target-sub-options">
                {(subCategoriesMap[subTgtCat] || []).map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
            <button
              type="submit"
              disabled={!subSrcCat || !subSrcName || !subTgtCat || !subTgtName.trim() || (subSrcCat === subTgtCat && subSrcName === subTgtName.trim())}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-xs font-bold text-slate-950 h-[34px] cursor-pointer"
            >
              Merge Sub Now
            </button>
          </div>
          <p className="text-[10.5px] text-slate-400">
            Example: merge <strong>Health › Google Drive Sub</strong> into <strong>Entertainment › Google Drive Subscription</strong>, or <strong>Loan › Personal loan</strong> into <strong>Loan › Personal Loan</strong>.
          </p>
        </form>
      )}

      {/* Add New Category Bar */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl bg-orbit-card border border-white/8 p-4 flex flex-wrap items-center gap-3"
      >
        <input
          type="text"
          placeholder="New category name (e.g. Subscriptions, Travel, Gym)..."
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          className="flex-1 min-w-[220px] px-3.5 py-2.5 rounded-xl bg-orbit-bg border border-white/10 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!newName.trim()}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-xs font-semibold text-slate-950 transition"
        >
          <Plus className="w-4 h-4" /> Add Category
        </button>
      </form>

      {/* Active Categories & Sub-Categories Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
        {activeList.map((cat) => {
          const stat = statsMap.get(cat);
          const iconStyle = getCategoryIcon(cat, stat?.type || 'expense', 'w-5 h-5', customCategoryIcons);
          const kind = inferCategoryKind(cat, categoryKinds);
          const kindMeta = KIND_BADGE[kind];
          const nextKind = KIND_CYCLE[(KIND_CYCLE.indexOf(kind) + 1) % KIND_CYCLE.length];
          const subs = subCategoriesMap[cat] || [];

          return (
            <div
              key={cat}
              onClick={() => onOpenCategoryLedger(cat)}
              className="group rounded-2xl bg-orbit-card border border-white/8 hover:border-emerald-500/40 p-4 flex flex-col justify-between gap-3 relative transition cursor-pointer"
            >
              <div className="flex flex-col items-center text-center">
                <div
                  className="absolute top-2 right-2 flex items-center gap-1 opacity-70 group-hover:opacity-100 transition"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => onCustomizeIcon(cat)}
                    title="Change icon & color"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition"
                  >
                    <Palette className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onArchiveCategory(cat)}
                    title="Archive category (preserves past data)"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-amber-400 hover:bg-amber-500/10 transition"
                  >
                    <Archive className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center mb-2.5 mt-1 ${iconStyle.bg} ${iconStyle.text}`}
                >
                  {iconStyle.icon}
                </div>

                <div className="text-xs font-semibold text-white line-clamp-2 leading-snug mb-1">
                  {cat}
                </div>

                <div className="text-[10px] text-slate-500 font-mono-num mb-2">
                  {stat ? `${stat.count} txns · ${formatINR(stat.total, true)}` : '0 txns'}
                </div>

                {stat?.type !== 'income' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSetCategoryKind(cat, nextKind);
                    }}
                    title="Click to cycle Need / Want / Save for 50/30/20 analytics"
                    className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full transition ${kindMeta.cls}`}
                  >
                    {kindMeta.label}
                  </button>
                )}
              </div>

              {/* Sub-Categories Chips + Quick Add */}
              <div
                className="pt-2.5 border-t border-white/6 space-y-1.5"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex flex-wrap items-center gap-1">
                  {subs.map((sub) => (
                    <span
                      key={sub}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orbit-bg border border-white/8 text-[10px] text-slate-300"
                    >
                      {sub}
                      {onRemoveSubCategory && (
                        <button
                          type="button"
                          onClick={() => onRemoveSubCategory(cat, sub)}
                          title={`Remove sub-category "${sub}"`}
                          className="text-slate-500 hover:text-rose-400"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </span>
                  ))}
                  {onAddSubCategory && addingSubFor !== cat && (
                    <button
                      type="button"
                      onClick={() => {
                        setAddingSubFor(cat);
                        setNewSubInput('');
                      }}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-indigo-500/15 hover:bg-indigo-500/25 text-[10px] font-semibold text-indigo-300 transition"
                    >
                      <Plus className="w-2.5 h-2.5" /> Sub
                    </button>
                  )}
                </div>

                {onAddSubCategory && addingSubFor === cat && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (newSubInput.trim()) {
                        onAddSubCategory(cat, newSubInput.trim());
                      }
                      setNewSubInput('');
                      setAddingSubFor(null);
                    }}
                    className="flex items-center gap-1"
                  >
                    <input
                      type="text"
                      autoFocus
                      placeholder="Sub-category..."
                      value={newSubInput}
                      onChange={(e) => setNewSubInput(e.target.value)}
                      className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-orbit-bg border border-indigo-500/40 text-[11px] text-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-2 py-1 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-[10px]"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddingSubFor(null)}
                      className="p-1 text-slate-400 hover:text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </form>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Archived Categories Section */}
      {archivedList.length > 0 && (
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Archive className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-semibold text-white">Archived Categories</h3>
            <span className="text-[11px] text-slate-500">
              Hidden from new transactions · Historical data preserved
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {archivedList.map((cat) => {
              const stat = statsMap.get(cat);
              const iconStyle = getCategoryIcon(cat, stat?.type || 'expense', 'w-4 h-4', customCategoryIcons);
              return (
                <div
                  key={cat}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-orbit-bg border border-white/6 opacity-80"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${iconStyle.bg} ${iconStyle.text}`}>
                      {iconStyle.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-200 truncate">{cat}</div>
                      <div className="text-[10px] text-slate-500 font-mono-num">
                        {stat ? `${stat.count} txns` : '0 txns'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onRestoreCategory(cat)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-[11px] font-semibold transition"
                    >
                      <RotateCcw className="w-3 h-3" /> Restore
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const msg =
                          stat && stat.count > 0
                            ? `Permanently delete "${cat}"? Its ${stat.count} historical transactions will be reassigned to "others" so your account balances stay untouched.`
                            : `Permanently delete "${cat}"?`;
                        if (await orbitConfirm({ title: 'Delete Category', message: msg })) {
                          onDeleteArchivedCategory(cat);
                        }
                      }}
                      title="Permanently delete archived category"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
