import React, { useMemo, useState } from 'react';
import { Check, Search, Trash2, X } from 'lucide-react';
import { getCurrencySymbol } from '../../../../core/currency';
import { normalizeGroceryKey } from '../../../tasks/components/homeshop/groceryMaster';
import type { GroceryPantryItem } from '../../../tasks/types';
import {
  BILL_QTY_UNITS,
  buildEmptyRowsFromGrocerySelection,
  computeItemsTotal,
  guessGroceryCategoryFromName,
  parsePlainTextBillRows,
} from '../../billItems';
import { formatINR } from '../../store';
import type { LineItemQtyUnit, TransactionLineItem } from '../../types';

interface TransactionItemsEditorProps {
  profileId?: string;
  items: TransactionLineItem[];
  pantrySuggestions: GroceryPantryItem[];
  enteredAmount: number;
  pasteOpen: boolean;
  pickerOpen: boolean;
  syncToGrocery: boolean;
  syncRowIds: string[];
  syncTargets: Record<string, string>; // lineItemId -> groceryItemId or '__new__'
  feedback: { tone: 'ok' | 'err'; msg: string } | null;
  onSetPasteOpen: (v: boolean) => void;
  onSetPickerOpen: (v: boolean) => void;
  onSetFeedback: (f: { tone: 'ok' | 'err'; msg: string } | null) => void;
  onChangeItems: (next: TransactionLineItem[]) => void;
  onApplyTotalToAmount: (total: number) => void;
  onChangeSyncToGrocery: (next: boolean) => void;
  onChangeSyncRowIds: (next: string[]) => void;
  onChangeSyncTargets: (next: Record<string, string>) => void;
}

export const TransactionItemsEditor: React.FC<TransactionItemsEditorProps> = ({
  profileId,
  items,
  pantrySuggestions,
  enteredAmount,
  pasteOpen,
  pickerOpen,
  syncToGrocery,
  syncRowIds,
  syncTargets,
  feedback,
  onSetPasteOpen,
  onSetPickerOpen,
  onSetFeedback,
  onChangeItems,
  onApplyTotalToAmount,
  onChangeSyncToGrocery,
  onChangeSyncRowIds,
  onChangeSyncTargets,
}) => {
  const [pasteText, setPasteText] = useState('');
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickedIds, setPickedIds] = useState<Set<string>>(new Set());

  const itemsTotal = computeItemsTotal(items);
  const sym = getCurrencySymbol();
  const diff = Math.round((enteredAmount - itemsTotal) * 100) / 100;

  const filteredPantry = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    const sorted = [...pantrySuggestions].sort((a, b) => {
      const score = (g: GroceryPantryItem) =>
        g.checked ? 0 : g.stockStatus === 'out_of_stock' ? 1 : g.stockStatus === 'running_low' ? 2 : 3;
      const d = score(a) - score(b);
      return d !== 0 ? d : a.name.localeCompare(b.name);
    });
    if (!q) return sorted;
    return sorted.filter((g) => `${g.name} ${g.category}`.toLowerCase().includes(q));
  }, [pantrySuggestions, pickerSearch]);

  const updateRow = (id: string, patch: Partial<TransactionLineItem>) => {
    onChangeItems(
      items.map((row) => {
        if (row.id !== id) return row;
        const merged = { ...row, ...patch };
        if ('name' in patch && typeof patch.name === 'string') {
          merged.groceryCategory = guessGroceryCategoryFromName(patch.name);
        }
        if ('qtyValue' in patch || 'qtyUnit' in patch) {
          const val = merged.qtyValue;
          const unit = merged.qtyUnit || '';
          merged.qty =
            val && Number.isFinite(val) && val > 0
              ? unit
                ? `${val} ${unit}`
                : String(val)
              : undefined;
        }
        return merged;
      })
    );
  };

  const removeRow = (id: string) => {
    onChangeItems(items.filter((r) => r.id !== id));
    onChangeSyncRowIds(syncRowIds.filter((x) => x !== id));
  };

  const handleParseText = () => {
    const parsed = parsePlainTextBillRows(pasteText);
    if (parsed.length === 0) {
      onSetFeedback({ tone: 'err', msg: 'No items found. Try one per line, e.g. "Tomato 1kg 60".' });
      return;
    }
    const next = [...items.filter((r) => r.name.trim() || r.price > 0), ...parsed];
    onChangeItems(next);
    const sum = computeItemsTotal(next);
    if (sum > 0 && enteredAmount <= 0) onApplyTotalToAmount(sum);
    setPasteText('');
    onSetPasteOpen(false);
    onSetFeedback({ tone: 'ok', msg: `Added ${parsed.length} item${parsed.length === 1 ? '' : 's'} from text` });
  };

  const handleAddPickedEmptyRows = () => {
    const chosen = pantrySuggestions.filter((g) => pickedIds.has(g.id));
    if (chosen.length === 0) {
      onSetFeedback({ tone: 'err', msg: 'Select at least one Grocery item first.' });
      return;
    }
    // Load EMPTY rows only (name + blank qty + price 0) — never pre-fill old values!
    const newRows = buildEmptyRowsFromGrocerySelection(chosen);
    onChangeItems([...items.filter((r) => r.name.trim() || r.price > 0), ...newRows]);
    setPickedIds(new Set());
    setPickerSearch('');
    onSetPickerOpen(false);
    onSetFeedback({
      tone: 'ok',
      msg: `Added ${newRows.length} empty row${newRows.length === 1 ? '' : 's'} — enter qty & paid price.`,
    });
  };

  const handleToggleSyncMaster = (checked: boolean) => {
    onChangeSyncToGrocery(checked);
    if (checked) {
      // Pre-map obvious exact name matches in dropdown, let user uncheck/change any row freely
      const nextTargets: Record<string, string> = { ...syncTargets };
      for (const r of items) {
        if (!r.name.trim() || nextTargets[r.id]) continue;
        if (r.groceryItemId && pantrySuggestions.some((g) => g.id === r.groceryItemId)) {
          nextTargets[r.id] = r.groceryItemId;
        } else {
          const hit = pantrySuggestions.find(
            (g) => normalizeGroceryKey(g.name) === normalizeGroceryKey(r.name)
          );
          nextTargets[r.id] = hit ? hit.id : '__new__';
        }
      }
      onChangeSyncTargets(nextTargets);
      if (syncRowIds.length === 0) {
        onChangeSyncRowIds(items.filter((r) => r.name.trim()).map((r) => r.id));
      }
    }
  };

  const nothingOpen = !pasteOpen && !pickerOpen && items.length === 0 && !feedback;
  if (nothingOpen) return null;

  return (
    <div className="rounded-xl bg-orbit-bg border border-white/10 p-2.5 space-y-2.5 orbit-enter-card">
      <datalist id="orbit-grocery-suggestions">
        {pantrySuggestions.map((g) => (
          <option key={g.id} value={g.name} />
        ))}
      </datalist>

      {/* Offline text bill paste drawer */}
      {pasteOpen && (
        <div className="p-2.5 rounded-lg bg-orbit-card border border-indigo-500/30 space-y-2">
          <div className="flex items-center justify-between text-[10.5px] font-semibold text-indigo-300">
            <span>Paste Bill Text (Offline)</span>
            <button
              type="button"
              onClick={() => onSetPasteOpen(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
              aria-label="Close paste drawer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <textarea
            rows={3}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={'One item per line:\nTomato 1kg 60\nOnion - 2 kg - 90\nCarrot 500g 45'}
            className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none resize-none"
          />
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => onSetPasteOpen(false)}
              className="px-2.5 py-1 rounded-lg text-[11px] text-slate-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleParseText}
              className="px-3 py-1 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white text-[11px] font-bold cursor-pointer"
            >
              Parse Rows
            </button>
          </div>
        </div>
      )}

      {/* Opt-in Selectable Grocery Picker (loads EMPTY rows only — nothing pulled without asking!) */}
      {pickerOpen && (
        <div className="p-2.5 rounded-lg bg-orbit-card border border-amber-500/30 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-semibold text-amber-300">
              Select Grocery Items (loads empty qty &amp; price)
            </span>
            <button
              type="button"
              onClick={() => onSetPickerOpen(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
              aria-label="Close grocery picker"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {pantrySuggestions.length === 0 ? (
            <p className="text-[11px] text-slate-500 py-2">
              No items in Life Desk → Grocery yet. Use Add Row or Scan Bill.
            </p>
          ) : (
            <>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Search Grocery pantry..."
                  className="w-full h-8 pl-8 pr-2 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
                />
              </div>
              <div className="max-h-40 overflow-y-auto divide-y divide-white/5 rounded-lg border border-white/8 bg-orbit-bg">
                {filteredPantry.map((g) => {
                  const sel = pickedIds.has(g.id);
                  return (
                    <label
                      key={g.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs cursor-pointer hover:bg-white/[0.04]"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={sel}
                          onChange={() =>
                            setPickedIds((prev) => {
                              const next = new Set(prev);
                              if (next.has(g.id)) next.delete(g.id);
                              else next.add(g.id);
                              return next;
                            })
                          }
                          className="w-3.5 h-3.5 accent-emerald-500 rounded shrink-0"
                        />
                        <span className="text-slate-200 truncate">{g.name}</span>
                      </span>
                      <span className="text-[10px] text-slate-500 shrink-0">
                        {g.checked ? 'Cart' : g.stockStatus === 'out_of_stock' ? 'Need to Buy' : g.stockStatus === 'running_low' ? 'Low' : g.category}
                      </span>
                    </label>
                  );
                })}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] text-slate-400">
                  {pickedIds.size} selected
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPickedIds(new Set())}
                    className="px-2 py-1 text-[11px] text-slate-400 hover:text-white cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    disabled={pickedIds.size === 0}
                    onClick={handleAddPickedEmptyRows}
                    className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-[11px] font-bold cursor-pointer"
                  >
                    Add Selected ({pickedIds.size})
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center justify-between gap-2 text-[11px] px-2.5 py-1.5 rounded-lg border ${
            feedback.tone === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
          }`}
        >
          <span>{feedback.msg}</span>
          <button
            type="button"
            onClick={() => onSetFeedback(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss message"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Item rows */}
      {items.length > 0 && (
        <div className="space-y-1.5">
          <div className="hidden sm:grid grid-cols-12 gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <span className="col-span-5">Item</span>
            <span className="col-span-4">Qty</span>
            <span className="col-span-2 text-right">Price ({sym})</span>
            <span className="col-span-1" />
          </div>

          <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
            {items.map((row) => (
              <div
                key={row.id}
                className="grid grid-cols-12 gap-1.5 items-center p-1.5 sm:p-1 rounded-lg bg-orbit-card border border-white/6"
              >
                <input
                  type="text"
                  list="orbit-grocery-suggestions"
                  aria-label="Item name"
                  placeholder="Item name"
                  value={row.name}
                  onChange={(e) => updateRow(row.id, { name: e.target.value })}
                  className="col-span-12 sm:col-span-5 h-8 px-2 rounded-md bg-orbit-bg border border-white/10 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500/50 focus:outline-none"
                />
                <div className="col-span-6 sm:col-span-4 flex items-center gap-1 min-w-0">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    aria-label="Item quantity"
                    placeholder="Qty"
                    value={row.qtyValue ?? ''}
                    onChange={(e) =>
                      updateRow(row.id, {
                        qtyValue: e.target.value === '' ? undefined : parseFloat(e.target.value),
                      })
                    }
                    className="w-full min-w-0 h-8 px-2 rounded-md bg-orbit-bg border border-white/10 text-xs font-mono-num text-white placeholder:text-slate-500 focus:border-emerald-500/50 focus:outline-none"
                  />
                  <select
                    aria-label="Item unit"
                    value={row.qtyUnit || ''}
                    onChange={(e) => updateRow(row.id, { qtyUnit: e.target.value as LineItemQtyUnit })}
                    className="h-8 px-1 rounded-md bg-orbit-bg border border-white/10 text-[11px] text-slate-200 focus:outline-none shrink-0"
                  >
                    {BILL_QTY_UNITS.map((u) => (
                      <option key={u.value || 'none'} value={u.value} className="bg-orbit-card">
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="number"
                  min="0"
                  step="any"
                  aria-label="Item price"
                  placeholder="0"
                  value={row.price > 0 ? row.price : ''}
                  onChange={(e) =>
                    updateRow(row.id, {
                      price: e.target.value === '' ? 0 : Math.max(0, parseFloat(e.target.value) || 0),
                    })
                  }
                  className="col-span-4 sm:col-span-2 h-8 px-2 rounded-md bg-orbit-bg border border-white/10 text-xs font-mono-num text-right text-white placeholder:text-slate-500 focus:border-emerald-500/50 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => removeRow(row.id)}
                  aria-label={`Remove ${row.name || 'item'}`}
                  className="col-span-2 sm:col-span-1 h-8 rounded-md text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Total sync bar */}
          <div className="pt-2 border-t border-white/8 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-mono-num text-slate-300">
                Items Total: <strong className="text-white">{formatINR(itemsTotal)}</strong>
                {enteredAmount > 0 && Math.abs(diff) > 0.01 && (
                  <span className={`ml-1.5 ${diff > 0 ? 'text-amber-300' : 'text-rose-400'}`}>
                    ({diff > 0 ? `${formatINR(diff)} unitemized` : `${formatINR(Math.abs(diff))} over`})
                  </span>
                )}
                {enteredAmount > 0 && Math.abs(diff) <= 0.01 && (
                  <span className="ml-1.5 text-emerald-400 inline-flex items-center gap-0.5">
                    <Check className="w-3 h-3" /> Matched
                  </span>
                )}
              </span>
              {itemsTotal > 0 && Math.abs(diff) > 0.01 && (
                <button
                  type="button"
                  onClick={() => onApplyTotalToAmount(itemsTotal)}
                  className="px-2 py-0.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 font-semibold cursor-pointer"
                >
                  Use {formatINR(itemsTotal)}
                </button>
              )}
            </div>

            {/* Strictly opt-in Grocery stock update with per-row target item selector */}
            {profileId && (
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={syncToGrocery}
                    onChange={(e) => handleToggleSyncMaster(e.target.checked)}
                    className="w-3.5 h-3.5 accent-emerald-500 rounded"
                  />
                  <span>
                    Update <strong className="text-white">Grocery stock</strong> on save (select items below)
                  </span>
                </label>

                {syncToGrocery && (
                  <div className="rounded-lg bg-orbit-card border border-emerald-500/25 p-2 space-y-1.5 max-h-36 overflow-y-auto">
                    {items
                      .filter((r) => r.name.trim())
                      .map((r) => {
                        const checked = syncRowIds.includes(r.id);
                        return (
                          <div key={`sync_${r.id}`} className="flex flex-wrap sm:flex-nowrap items-center gap-2 text-[11px]">
                            <label className="flex items-center gap-1.5 min-w-0 flex-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  onChangeSyncRowIds(
                                    checked
                                      ? syncRowIds.filter((x) => x !== r.id)
                                      : [...syncRowIds, r.id]
                                  )
                                }
                                className="w-3.5 h-3.5 accent-emerald-500 rounded shrink-0"
                              />
                              <span className="truncate text-slate-200">{r.name}</span>
                            </label>
                            {checked && (
                              <select
                                aria-label={`Map ${r.name} to grocery item`}
                                value={syncTargets[r.id] || '__new__'}
                                onChange={(e) =>
                                  onChangeSyncTargets({ ...syncTargets, [r.id]: e.target.value })
                                }
                                className="h-7 px-2 rounded-md bg-orbit-bg border border-white/10 text-[10.5px] text-slate-200 max-w-[170px] shrink-0"
                              >
                                <option value="__new__" className="bg-orbit-card">
                                  + Add as new item
                                </option>
                                {pantrySuggestions.map((g) => (
                                  <option key={g.id} value={g.id} className="bg-orbit-card">
                                    Match: {g.name}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
