import React, { useMemo, useState } from 'react';
import { Check, Plus, RotateCcw, Star, Trash2, X, CalendarCheck2, Eraser } from 'lucide-react';
import { orbitConfirm } from '../../../../shell/ConfirmDialog';
import type { GroceryCategory, GroceryPantryItem, GroceryQtyUnit, PantryStockStatus } from '../../types';
import {
  GROCERY_CATS,
  GROCERY_QTY_UNITS,
  STOCK_META,
  STOCK_ORDER,
  formatQuantifiedQty,
  normalizeGroceryKey,
  parseQuantifiedQty,
  resetItemsQuantities,
  todayIsoDate,
} from './groceryMaster';

interface GroceryBulkEditTableProps {
  initialItems: GroceryPantryItem[];
  masterItems: GroceryPantryItem[];
  onSaveAll: (nextItems: GroceryPantryItem[]) => void;
  onAddSelectedToMaster: (selected: GroceryPantryItem[]) => void;
  onCancel: () => void;
}

export const GroceryBulkEditTable: React.FC<GroceryBulkEditTableProps> = ({
  initialItems,
  masterItems,
  onSaveAll,
  onAddSelectedToMaster,
  onCancel,
}) => {
  const [drafts, setDrafts] = useState<GroceryPantryItem[]>(() =>
    initialItems.map((i) => ({ ...i }))
  );
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkStatus, setBulkStatus] = useState<PantryStockStatus>('need_to_check');
  const [bulkCat, setBulkCat] = useState<GroceryCategory>('Food');
  const [search, setSearch] = useState('');

  const masterKeys = useMemo(
    () => new Set(masterItems.map((m) => normalizeGroceryKey(m.name))),
    [masterItems]
  );

  const visibleDrafts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return drafts;
    return drafts.filter((d) =>
      `${d.name} ${d.qty} ${d.category} ${STOCK_META[d.stockStatus].label}`.toLowerCase().includes(q)
    );
  }, [drafts, search]);

  const allVisibleSelected =
    visibleDrafts.length > 0 && visibleDrafts.every((d) => selectedIds.has(d.id));

  const toggleSelectAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        visibleDrafts.forEach((d) => next.delete(d.id));
      } else {
        visibleDrafts.forEach((d) => next.add(d.id));
      }
      return next;
    });
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const patchRow = (id: string, patch: Partial<GroceryPantryItem>) => {
    setDrafts((prev) =>
      prev.map((row) =>
        row.id === id ? { ...row, ...patch, updatedAt: new Date().toISOString() } : row
      )
    );
  };

  const targetIds = selectedIds.size > 0 ? selectedIds : undefined;

  const applyBulkStatus = () => {
    const today = todayIsoDate();
    setDrafts((prev) =>
      prev.map((r) =>
        !targetIds || targetIds.has(r.id)
          ? { ...r, stockStatus: bulkStatus, lastCheckedOn: today, updatedAt: new Date().toISOString() }
          : r
      )
    );
  };

  const applyBulkCategory = () => {
    setDrafts((prev) =>
      prev.map((r) =>
        !targetIds || targetIds.has(r.id)
          ? { ...r, category: bulkCat, updatedAt: new Date().toISOString() }
          : r
      )
    );
  };

  const applyResetQty = (mode: 'blank' | 'master') => {
    setDrafts((prev) => resetItemsQuantities(prev, mode, masterItems, targetIds));
  };

  const applyStampToday = () => {
    const today = todayIsoDate();
    setDrafts((prev) =>
      prev.map((r) =>
        !targetIds || targetIds.has(r.id)
          ? { ...r, lastCheckedOn: today, updatedAt: new Date().toISOString() }
          : r
      )
    );
  };

  const handleAddRow = () => {
    const id = `groc_b_${Date.now().toString(36)}_${drafts.length}`;
    setDrafts((prev) => [
      ...prev,
      {
        id,
        name: '',
        qty: '',
        category: 'Food',
        stockStatus: 'need_to_check',
        checked: false,
        updatedAt: new Date().toISOString(),
      },
    ]);
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0) return;
    const ok = await orbitConfirm({
      title: 'Remove from Active List',
      message: `Remove ${selectedIds.size} selected row(s) from your Active list?${
        masterItems.length > 0
          ? ` Your saved Master List (${masterItems.length} items) will NOT be deleted.`
          : ''
      }`,
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    setDrafts((prev) => prev.filter((r) => !selectedIds.has(r.id)));
    setSelectedIds(new Set());
  };

  const handleClearAllActive = async () => {
    if (drafts.length === 0) return;
    const ok = await orbitConfirm({
      title: 'Clear All Active List Rows',
      message: `Remove all ${drafts.length} row(s) from your Active list?${
        masterItems.length > 0
          ? ` Your saved Master List (${masterItems.length} items) will NOT be affected — click "Add from Master" anytime to bring them back.`
          : ''
      }`,
      confirmLabel: 'Clear All',
      tone: 'danger',
    });
    if (!ok) return;
    setDrafts([]);
    setSelectedIds(new Set());
  };

  const handleSave = () => {
    const cleaned = drafts
      .map((d) => ({ ...d, name: d.name.trim(), qty: d.qty.trim() }))
      .filter((d) => d.name.length > 0);
    onSaveAll(cleaned);
  };

  return (
    <div className="rounded-2xl bg-orbit-card border border-emerald-500/35 overflow-hidden space-y-0">
      {/* Header / Action Bar */}
      <div className="p-3 border-b border-white/8 bg-emerald-500/[0.06] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold text-emerald-300">
            Bulk Edit Active List ({drafts.length} rows)
          </span>
          {masterItems.length > 0 && (
            <span className="px-2 py-0.5 rounded-lg bg-amber-500/12 border border-amber-500/25 text-[10px] font-semibold text-amber-300">
              Master List ({masterItems.length}) protected
            </span>
          )}
          <span className="text-[11px] text-slate-400">
            {selectedIds.size > 0
              ? `${selectedIds.size} selected`
              : 'No rows checked — bulk actions apply to all rows'}
          </span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter rows..."
            className="px-2.5 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[11px] text-white w-36"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleAddRow}
            className="px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 text-[11px] font-semibold text-white flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Row
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-slate-300 flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" /> Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" /> Save All Changes
          </button>
        </div>
      </div>

      {/* Bulk Operations Strip */}
      <div className="px-3 py-2 border-b border-white/8 bg-orbit-bg/60 flex flex-wrap items-center gap-2 text-[11px]">
        <div className="flex items-center gap-1">
          <select
            value={bulkStatus}
            onChange={(e) => setBulkStatus(e.target.value as PantryStockStatus)}
            className="px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-slate-200"
          >
            {STOCK_ORDER.map((st) => (
              <option key={st} value={st}>
                {STOCK_META[st].label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={applyBulkStatus}
            className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/30 text-sky-300 font-semibold cursor-pointer"
          >
            Apply Status
          </button>
        </div>

        <div className="flex items-center gap-1">
          <select
            value={bulkCat}
            onChange={(e) => setBulkCat(e.target.value as GroceryCategory)}
            className="px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-slate-200"
          >
            {GROCERY_CATS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={applyBulkCategory}
            className="px-2.5 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 text-indigo-300 font-semibold cursor-pointer"
          >
            Apply Category
          </button>
        </div>

        <button
          type="button"
          onClick={() => applyResetQty('blank')}
          className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 font-semibold flex items-center gap-1 cursor-pointer"
          title="Blank out Quantity for selected/all rows"
        >
          <Eraser className="w-3 h-3" /> Reset Qty (Blank)
        </button>

        {masterItems.length > 0 && (
          <button
            type="button"
            onClick={() => applyResetQty('master')}
            className="px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 border border-white/10 text-slate-200 font-semibold flex items-center gap-1 cursor-pointer"
            title="Restore default Quantity from saved Master Sheet"
          >
            <RotateCcw className="w-3 h-3" /> Restore Master Qty
          </button>
        )}

        <button
          type="button"
          onClick={applyStampToday}
          className="px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 border border-white/10 text-slate-200 font-semibold flex items-center gap-1 cursor-pointer"
        >
          <CalendarCheck2 className="w-3 h-3" /> Stamp Today
        </button>

        <button
          type="button"
          onClick={() => {
            const chosen = (
              selectedIds.size > 0 ? drafts.filter((r) => selectedIds.has(r.id)) : drafts
            ).filter((r) => r.name.trim().length > 0);
            onAddSelectedToMaster(chosen);
          }}
          className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/35 text-emerald-300 font-semibold flex items-center gap-1 cursor-pointer"
        >
          <Star className="w-3 h-3" />
          Add {selectedIds.size > 0 ? `${selectedIds.size} ` : 'All '}to Master
        </button>

        <div className="flex items-center gap-1.5 ml-auto">
          {selectedIds.size > 0 && (
            <button
              type="button"
              onClick={handleDeleteSelected}
              className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" /> Remove ({selectedIds.size})
            </button>
          )}
          {drafts.length > 0 && (
            <button
              type="button"
              onClick={handleClearAllActive}
              className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold flex items-center gap-1 cursor-pointer"
              title="Clear all rows from Active list (Master List stays safe)"
            >
              <Trash2 className="w-3 h-3" /> Clear All
            </button>
          )}
        </div>
      </div>

      {/* Spreadsheet Grid */}
      <div className="overflow-x-auto max-h-[60vh]">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-orbit-sidebar border-b border-white/10 text-[10px] uppercase tracking-wide text-slate-300">
            <tr>
              <th className="py-2.5 px-3 w-8">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={toggleSelectAll}
                  aria-label="Select all rows"
                  className="accent-emerald-500 cursor-pointer"
                />
              </th>
              <th className="py-2.5 px-2 min-w-[180px]">Item</th>
              <th className="py-2.5 px-2 w-36">Quantity</th>
              <th className="py-2.5 px-2 w-36">Category</th>
              <th className="py-2.5 px-2 w-40">Pantry Status</th>
              <th className="py-2.5 px-2 w-36">Last checked on</th>
              <th className="py-2.5 px-2 w-10" />
            </tr>
          </thead>
          <tbody className="divide-y divide-white/6">
            {visibleDrafts.map((row) => {
              const isMaster = masterKeys.has(normalizeGroceryKey(row.name));
              return (
                <tr
                  key={row.id}
                  className={selectedIds.has(row.id) ? 'bg-emerald-500/10' : 'hover:bg-white/[0.02]'}
                >
                  <td className="py-1.5 px-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(row.id)}
                      onChange={() => toggleOne(row.id)}
                      aria-label={`Select ${row.name || 'row'}`}
                      className="accent-emerald-500 cursor-pointer"
                    />
                  </td>
                  <td className="py-1.5 px-2">
                    <div className="flex items-center gap-1.5">
                      {isMaster && (
                        <span title="Saved in Master Sheet" className="text-amber-400 shrink-0">
                          <Star className="w-3 h-3 fill-amber-400/40" />
                        </span>
                      )}
                      <input
                        value={row.name}
                        onChange={(e) => patchRow(row.id, { name: e.target.value })}
                        placeholder="Item name"
                        className="w-full px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white focus:border-emerald-500/50 focus:outline-none"
                      />
                    </div>
                  </td>
                  <td className="py-1.5 px-2">
                    {(() => {
                      const pq = row.qtyValue !== undefined || row.qtyUnit !== undefined
                        ? { qtyValue: row.qtyValue, qtyUnit: row.qtyUnit || ('' as GroceryQtyUnit) }
                        : parseQuantifiedQty(row.qty);
                      return (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={pq.qtyValue ?? ''}
                            onChange={(e) => {
                              const raw = e.target.value;
                              const nextVal = raw === '' ? undefined : Number(raw);
                              const nextUnit = pq.qtyUnit || '';
                              patchRow(row.id, {
                                qtyValue: nextVal,
                                qtyUnit: nextUnit,
                                qty: formatQuantifiedQty(nextVal, nextUnit),
                              });
                            }}
                            placeholder="0"
                            className="w-16 px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-xs font-mono-num text-slate-200 focus:border-emerald-500/50 focus:outline-none"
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
                            className="w-[62px] px-1 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[11px] text-slate-200"
                          >
                            {GROCERY_QTY_UNITS.map((u) => (
                              <option key={u.value || 'none'} value={u.value}>
                                {u.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })()}
                  </td>
                  <td className="py-1.5 px-2">
                    <select
                      value={row.category}
                      onChange={(e) =>
                        patchRow(row.id, { category: e.target.value as GroceryCategory })
                      }
                      className="w-full px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-xs text-slate-200"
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
                        patchRow(row.id, {
                          stockStatus: e.target.value as PantryStockStatus,
                          lastCheckedOn: todayIsoDate(),
                        })
                      }
                      className={`w-full px-2 py-1 rounded-lg border text-[11px] font-semibold ${STOCK_META[row.stockStatus].cls}`}
                    >
                      {STOCK_ORDER.map((st) => (
                        <option key={st} value={st} className="bg-orbit-bg text-slate-100">
                          {STOCK_META[st].label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-1.5 px-2">
                    <input
                      type="date"
                      value={row.lastCheckedOn || ''}
                      onChange={(e) => patchRow(row.id, { lastCheckedOn: e.target.value || undefined })}
                      className="w-full px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[11px] font-mono-num text-slate-300"
                    />
                  </td>
                  <td className="py-1.5 px-2 text-right">
                    <button
                      type="button"
                      onClick={() => setDrafts((prev) => prev.filter((r) => r.id !== row.id))}
                      className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                      aria-label="Delete row"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
