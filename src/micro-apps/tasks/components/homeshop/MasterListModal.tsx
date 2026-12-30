import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type {
  GroceryCategory,
  GroceryPantryItem,
  GroceryQtyUnit,
  PantryStockStatus,
} from '../../types';
import {
  GROCERY_CATS,
  GROCERY_QTY_UNITS,
  STOCK_META,
  STOCK_ORDER,
  formatQuantifiedQty,
  normalizeGroceryKey,
  parseQuantifiedQty,
} from './groceryMaster';

interface MasterListModalProps {
  isOpen: boolean;
  masterItems: GroceryPantryItem[];
  activeItems: GroceryPantryItem[];
  onClose: () => void;
  onSaveMaster: (nextMaster: GroceryPantryItem[]) => void;
  onDeleteMaster: () => void;
  onOpenImport: () => void;
  onAddMissingToActive: () => void;
  onAddOneToActive: (item: GroceryPantryItem) => void;
  onStartFreshMonth: () => void;
}

export const MasterListModal: React.FC<MasterListModalProps> = ({
  isOpen,
  masterItems,
  activeItems,
  onClose,
  onSaveMaster,
  onDeleteMaster,
  onOpenImport,
  onAddMissingToActive,
  onAddOneToActive,
  onStartFreshMonth,
}) => {
  const [drafts, setDrafts] = useState<GroceryPantryItem[]>([]);
  const [search, setSearch] = useState('');
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDrafts(masterItems.map((m) => ({ ...m })));
      setSearch('');
      setDirty(false);
    }
  }, [isOpen, masterItems]);

  const activeKeySet = useMemo(
    () => new Set(activeItems.map((i) => normalizeGroceryKey(i.name))),
    [activeItems]
  );

  const missingCount = useMemo(
    () =>
      masterItems.filter((m) => {
        const k = normalizeGroceryKey(m.name);
        return k && !activeKeySet.has(k);
      }).length,
    [masterItems, activeKeySet]
  );

  const visibleDrafts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return drafts;
    return drafts.filter((d) =>
      `${d.name} ${d.qty} ${d.category}`.toLowerCase().includes(q)
    );
  }, [drafts, search]);

  if (!isOpen) return null;

  const patchRow = (id: string, patch: Partial<GroceryPantryItem>) => {
    setDirty(true);
    setDrafts((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch, updatedAt: new Date().toISOString() } : r))
    );
  };

  const handleAddRow = () => {
    setDirty(true);
    setDrafts((prev) => [
      {
        id: `mst_${Date.now().toString(36)}_${prev.length}`,
        name: '',
        qty: '',
        category: 'Food',
        stockStatus: 'need_to_check',
        checked: false,
        updatedAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  const handleRemoveRow = (id: string) => {
    setDirty(true);
    setDrafts((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSave = () => {
    onSaveMaster(drafts);
    setDirty(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-5 orbit-sheet-fade"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Master List Manager"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-4xl max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-orbit-card border border-amber-500/30 shadow-2xl overflow-hidden pb-safe orbit-enter-soft"
      >
        <div className="sm:hidden flex justify-center pt-2 pb-1">
          <div className="w-9 h-1 rounded-full bg-white/20" aria-hidden="true" />
        </div>
        {/* Header */}
        <div className="px-5 py-3.5 sm:py-4 border-b border-white/10 bg-amber-500/[0.06] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-400 fill-amber-400/35" />
              Master List Blueprint ({masterItems.length} saved)
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Deleting items from your Active Pantry list never touches this Master List.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Master List Manager"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center bg-white/6 hover:bg-white/12 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action Bar */}
        <div className="px-5 py-3 border-b border-white/8 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {masterItems.length > 0 && (
              <button
                type="button"
                onClick={onAddMissingToActive}
                className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Missing to List ({missingCount})
              </button>
            )}
            {masterItems.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartFreshMonth();
                }}
                className="px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Load Fresh Month
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenImport();
              }}
              className="px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 text-slate-200 font-semibold flex items-center gap-1 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Import New Master
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search master..."
                className="pl-8 pr-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-[11px] text-white w-36 focus:outline-none focus:border-amber-500/50"
              />
            </div>
            <button
              type="button"
              onClick={handleAddRow}
              className="px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 text-[11px] font-semibold text-white flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Row
            </button>
          </div>
        </div>

        {/* Editable Master Table */}
        <div className="flex-1 overflow-auto min-h-[200px]">
          {drafts.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400 space-y-3">
              <p>No Master List saved yet. Import a CSV/Excel sheet or add rows above.</p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenImport();
                }}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                Import Master List
              </button>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-orbit-bg border-b border-white/10 text-[10px] uppercase tracking-wide text-slate-300">
                <tr>
                  <th className="py-2 px-4 min-w-[180px]">Item</th>
                  <th className="py-2 px-2 w-40">Default Qty</th>
                  <th className="py-2 px-2 w-32">Category</th>
                  <th className="py-2 px-2 w-36">Default Status</th>
                  <th className="py-2 px-4 w-32 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {visibleDrafts.map((row) => {
                  const inActive = Boolean(
                    row.name.trim() && activeKeySet.has(normalizeGroceryKey(row.name))
                  );
                  const pq =
                    row.qtyValue !== undefined || row.qtyUnit !== undefined
                      ? { qtyValue: row.qtyValue, qtyUnit: row.qtyUnit || ('' as GroceryQtyUnit) }
                      : parseQuantifiedQty(row.qty);
                  return (
                    <tr key={row.id} className="hover:bg-white/[0.02]">
                      <td className="py-1.5 px-4">
                        <input
                          value={row.name}
                          onChange={(e) => patchRow(row.id, { name: e.target.value })}
                          placeholder="Item name"
                          className="w-full px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none focus:border-amber-500/50"
                        />
                      </td>
                      <td className="py-1.5 px-2">
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={pq.qtyValue ?? ''}
                            onChange={(e) => {
                              const raw = e.target.value;
                              const nextVal = raw === '' ? undefined : Number(raw);
                              patchRow(row.id, {
                                qtyValue: nextVal,
                                qtyUnit: pq.qtyUnit,
                                qty: formatQuantifiedQty(nextVal, pq.qtyUnit),
                              });
                            }}
                            placeholder="—"
                            className="w-16 px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-xs font-mono-num text-slate-200 focus:outline-none"
                          />
                          <select
                            value={pq.qtyUnit}
                            onChange={(e) => {
                              const nextUnit = e.target.value as GroceryQtyUnit;
                              patchRow(row.id, {
                                qtyValue: pq.qtyValue,
                                qtyUnit: nextUnit,
                                qty: formatQuantifiedQty(pq.qtyValue, nextUnit),
                              });
                            }}
                            className="w-16 px-1 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[11px] text-slate-200"
                          >
                            {GROCERY_QTY_UNITS.map((u) => (
                              <option key={u.value || 'none'} value={u.value}>
                                {u.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td className="py-1.5 px-2">
                        <select
                          value={row.category}
                          onChange={(e) =>
                            patchRow(row.id, { category: e.target.value as GroceryCategory })
                          }
                          className="w-full px-1.5 py-1 rounded-lg bg-orbit-bg border border-white/10 text-xs text-slate-200"
                        >
                          {GROCERY_CATS.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-1.5 px-2">
                        <select
                          value={row.stockStatus}
                          onChange={(e) =>
                            patchRow(row.id, { stockStatus: e.target.value as PantryStockStatus })
                          }
                          className={`w-full px-2 py-1 rounded-lg border text-[10px] font-semibold ${STOCK_META[row.stockStatus].cls}`}
                        >
                          {STOCK_ORDER.map((st) => (
                            <option key={st} value={st} className="bg-orbit-bg text-slate-100">
                              {STOCK_META[st].label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-1.5 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            disabled={!row.name.trim() || inActive}
                            onClick={() => onAddOneToActive(row)}
                            title={inActive ? 'Already in Active list' : 'Add to Active list'}
                            className={`px-2 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-0.5 ${
                              inActive
                                ? 'bg-emerald-500/12 text-emerald-400/70 cursor-default'
                                : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 cursor-pointer'
                            }`}
                          >
                            {inActive ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                            {inActive ? 'In list' : 'Add'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(row.id)}
                            aria-label={`Remove ${row.name || 'row'} from Master List`}
                            title="Remove from Master List"
                            className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 bg-orbit-bg">
          <div>
            {masterItems.length > 0 && (
              <button
                type="button"
                onClick={onDeleteMaster}
                className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete Master List
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-xl bg-white/6 hover:bg-white/12 text-xs font-semibold text-slate-300 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={!dirty}
              onClick={handleSave}
              className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" /> Save Master Changes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
