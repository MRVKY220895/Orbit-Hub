import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckSquare,
  ExternalLink,
  Pencil,
  Square,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { getCurrencySymbol } from '../../../../core/currency';
import type {
  GroceryCategory,
  GroceryPantryItem,
  GroceryQtyUnit,
  PantryStockStatus,
} from '../../types';
import { GROCERY_CATS, STOCK_META, STOCK_ORDER } from './homeShopMeta';
import { GROCERY_QTY_UNITS, formatQuantifiedQty, parseQuantifiedQty, todayIsoDate } from './groceryMaster';

type SortKey = 'name' | 'qty' | 'price' | 'category' | 'status' | 'date';
type SortDir = 'asc' | 'desc';
type StatusFilter = 'to_buy' | 'out_of_stock' | 'need_to_check' | 'running_low' | 'in_pantry' | 'not_required' | 'checked' | 'all';

interface GroceryInlineTableProps {
  items: GroceryPantryItem[];
  allItemsCount: number;
  masterKeySet: Set<string>;
  gSearch: string;
  gFilter: StatusFilter;
  gCatFilter: string;
  onChangeSearch: (v: string) => void;
  onChangeFilter: (v: StatusFilter) => void;
  onChangeCatFilter: (v: string) => void;
  onInlinePatch: (id: string, patch: Partial<GroceryPantryItem>) => void;
  onAddToMaster: (items: GroceryPantryItem[]) => void;
  onStartEdit: (item: GroceryPantryItem) => void;
  onDelete: (id: string) => void;
}

const getItemQtyParts = (item: GroceryPantryItem) =>
  item.qtyValue !== undefined || item.qtyUnit !== undefined
    ? { qtyValue: item.qtyValue, qtyUnit: item.qtyUnit || ('' as GroceryQtyUnit) }
    : parseQuantifiedQty(item.qty);

export const GroceryInlineTable: React.FC<GroceryInlineTableProps> = ({
  items,
  allItemsCount,
  masterKeySet,
  gSearch,
  gFilter,
  gCatFilter,
  onChangeSearch,
  onChangeFilter,
  onChangeCatFilter,
  onInlinePatch,
  onAddToMaster,
  onStartEdit,
  onDelete,
}) => {
  const [editingNameId, setEditingNameId] = useState<string | null>(null);
  const [editingNameDraft, setEditingNameDraft] = useState('');
  const [qtyFilter, setQtyFilter] = useState<'all' | 'has' | 'blank'>('all');
  const [priceFilter, setPriceFilter] = useState<'all' | 'priced' | 'blank'>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'checked' | 'blank' | 'today'>('all');
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const today = todayIsoDate();

  const toggleSort = (key: SortKey) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir('asc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else {
      setSortKey(null);
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="w-3 h-3 text-slate-500 shrink-0" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-emerald-400 shrink-0" />
    ) : (
      <ArrowDown className="w-3 h-3 text-emerald-400 shrink-0" />
    );
  };

  const hasAnyFilter =
    Boolean(gSearch.trim()) ||
    gFilter !== 'all' ||
    gCatFilter !== 'ALL' ||
    qtyFilter !== 'all' ||
    priceFilter !== 'all' ||
    dateFilter !== 'all' ||
    sortKey !== null;

  const clearAllFilters = () => {
    onChangeSearch('');
    onChangeFilter('all');
    onChangeCatFilter('ALL');
    setQtyFilter('all');
    setPriceFilter('all');
    setDateFilter('all');
    setSortKey(null);
  };

  const displayItems = useMemo(() => {
    const filtered = items.filter((item) => {
      if (qtyFilter === 'has' && !item.qty && item.qtyValue === undefined) return false;
      if (qtyFilter === 'blank' && (item.qty || item.qtyValue !== undefined)) return false;
      if (priceFilter === 'priced' && !(item.estPrice && item.estPrice > 0)) return false;
      if (priceFilter === 'blank' && item.estPrice && item.estPrice > 0) return false;
      if (dateFilter === 'checked' && !item.lastCheckedOn) return false;
      if (dateFilter === 'blank' && item.lastCheckedOn) return false;
      if (dateFilter === 'today' && item.lastCheckedOn !== today) return false;
      return true;
    });
    if (!sortKey) return filtered;
    const mult = sortDir === 'asc' ? 1 : -1;
    return filtered.slice().sort((a, b) => {
      switch (sortKey) {
        case 'name':
          return a.name.localeCompare(b.name) * mult;
        case 'qty': {
          const av = getItemQtyParts(a).qtyValue ?? -1;
          const bv = getItemQtyParts(b).qtyValue ?? -1;
          return (av - bv) * mult;
        }
        case 'price':
          return ((a.estPrice ?? -1) - (b.estPrice ?? -1)) * mult;
        case 'category':
          return a.category.localeCompare(b.category) * mult;
        case 'status': {
          const diff = STOCK_ORDER.indexOf(a.stockStatus) - STOCK_ORDER.indexOf(b.stockStatus);
          return diff !== 0 ? diff * mult : a.name.localeCompare(b.name);
        }
        case 'date':
          return (a.lastCheckedOn || '').localeCompare(b.lastCheckedOn || '') * mult;
      }
    });
  }, [items, qtyFilter, priceFilter, dateFilter, sortKey, sortDir, today]);

  const commitInlineName = (item: GroceryPantryItem) => {
    const trimmed = editingNameDraft.trim();
    if (trimmed && trimmed !== item.name) {
      onInlinePatch(item.id, { name: trimmed });
    }
    setEditingNameId(null);
  };

  const thFilterCls =
    'w-full px-1.5 py-1 rounded-md bg-orbit-bg border border-white/10 text-[10px] font-normal normal-case tracking-normal text-slate-200 focus:outline-none focus:border-emerald-500/50 cursor-pointer';

  return (
    <div className="rounded-2xl bg-orbit-card border border-white/10 overflow-x-auto">
      <table className="w-full text-left border-collapse text-xs">
        <thead className="bg-orbit-sidebar border-b border-white/10 text-[10px] uppercase tracking-wide text-slate-300">
          <tr>
            <th className="pt-2.5 pb-1 px-3 w-8" />
            <th className="pt-2.5 pb-1 px-2 min-w-[165px]">
              <button
                type="button"
                onClick={() => toggleSort('name')}
                className="inline-flex items-center gap-1 uppercase hover:text-white cursor-pointer"
              >
                Item {renderSortIcon('name')}
              </button>
            </th>
            <th className="pt-2.5 pb-1 px-2 w-40">
              <button
                type="button"
                onClick={() => toggleSort('qty')}
                className="inline-flex items-center gap-1 uppercase hover:text-white cursor-pointer"
              >
                Quantity {renderSortIcon('qty')}
              </button>
            </th>
            <th className="pt-2.5 pb-1 px-2 w-24">
              <button
                type="button"
                onClick={() => toggleSort('price')}
                className="inline-flex items-center gap-1 uppercase hover:text-white cursor-pointer"
              >
                Price {renderSortIcon('price')}
              </button>
            </th>
            <th className="pt-2.5 pb-1 px-2 w-32">
              <button
                type="button"
                onClick={() => toggleSort('category')}
                className="inline-flex items-center gap-1 uppercase hover:text-white cursor-pointer"
              >
                Category {renderSortIcon('category')}
              </button>
            </th>
            <th className="pt-2.5 pb-1 px-2 w-36">
              <button
                type="button"
                onClick={() => toggleSort('status')}
                className="inline-flex items-center gap-1 uppercase hover:text-white cursor-pointer"
              >
                Pantry Status {renderSortIcon('status')}
              </button>
            </th>
            <th className="pt-2.5 pb-1 px-2 w-36">
              <button
                type="button"
                onClick={() => toggleSort('date')}
                className="inline-flex items-center gap-1 uppercase hover:text-white cursor-pointer"
              >
                Last checked on {renderSortIcon('date')}
              </button>
            </th>
            <th className="pt-2.5 pb-1 px-3 w-24 text-right">Actions</th>
          </tr>
          {/* Inline Column Header Filter Row */}
          <tr className="border-b border-white/10">
            <th className="pb-2 px-3">
              <button
                type="button"
                onClick={() => onChangeFilter(gFilter === 'checked' ? 'all' : 'checked')}
                title="Show only checked items"
                aria-label="Filter checked items"
                className={`cursor-pointer ${gFilter === 'checked' ? 'text-emerald-400' : 'text-slate-500 hover:text-slate-300'}`}
              >
                {gFilter === 'checked' ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
              </button>
            </th>
            <th className="pb-2 px-2">
              <input
                value={gSearch}
                onChange={(e) => onChangeSearch(e.target.value)}
                placeholder="Filter item..."
                aria-label="Filter Item column"
                className={`${thFilterCls} cursor-text`}
              />
            </th>
            <th className="pb-2 px-2">
              <select
                value={qtyFilter}
                onChange={(e) => setQtyFilter(e.target.value as typeof qtyFilter)}
                aria-label="Filter Quantity column"
                className={thFilterCls}
              >
                <option value="all">All Qty</option>
                <option value="has">Has Qty</option>
                <option value="blank">Blank Qty</option>
              </select>
            </th>
            <th className="pb-2 px-2">
              <select
                value={priceFilter}
                onChange={(e) => setPriceFilter(e.target.value as typeof priceFilter)}
                aria-label="Filter Price column"
                className={thFilterCls}
              >
                <option value="all">All</option>
                <option value="priced">Priced</option>
                <option value="blank">No Price</option>
              </select>
            </th>
            <th className="pb-2 px-2">
              <select
                value={gCatFilter}
                onChange={(e) => onChangeCatFilter(e.target.value)}
                aria-label="Filter Category column"
                className={thFilterCls}
              >
                <option value="ALL">All</option>
                {GROCERY_CATS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </th>
            <th className="pb-2 px-2">
              <select
                value={gFilter}
                onChange={(e) => onChangeFilter(e.target.value as StatusFilter)}
                aria-label="Filter Pantry Status column"
                className={thFilterCls}
              >
                <option value="all">All ({allItemsCount})</option>
                <option value="out_of_stock">Need to Buy</option>
                <option value="need_to_check">Need to check</option>
                <option value="running_low">Running Low</option>
                <option value="in_pantry">In stock</option>
                <option value="not_required">Not required</option>
                <option value="checked">In Cart</option>
              </select>
            </th>
            <th className="pb-2 px-2">
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value as typeof dateFilter)}
                aria-label="Filter Last checked column"
                className={thFilterCls}
              >
                <option value="all">All Dates</option>
                <option value="today">Today</option>
                <option value="checked">Checked</option>
                <option value="blank">Unchecked</option>
              </select>
            </th>
            <th className="pb-2 px-3 text-right">
              {hasAnyFilter && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 text-[10px] font-semibold normal-case cursor-pointer"
                >
                  <X className="w-2.5 h-2.5" /> Clear
                </button>
              )}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/6">
          {displayItems.length === 0 ? (
            <tr>
              <td colSpan={8} className="py-8 text-center text-xs text-slate-400">
                No items match your header filters.{' '}
                {hasAnyFilter && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="text-emerald-400 font-semibold hover:underline cursor-pointer"
                  >
                    Clear filters
                  </button>
                )}
              </td>
            </tr>
          ) : (
            displayItems.map((item) => {
              const isMaster = masterKeySet.has(item.name.trim().toLowerCase().replace(/\s+/g, ' '));
              const pq = getItemQtyParts(item);
              const isEditingName = editingNameId === item.id;
              return (
                <tr
                  key={item.id}
                  className={`transition ${item.checked ? 'bg-emerald-500/10' : 'hover:bg-white/[0.02]'}`}
                >
                  <td className="py-1.5 px-3">
                    <button
                      type="button"
                      onClick={() => onInlinePatch(item.id, { checked: !item.checked })}
                      className="text-emerald-400 cursor-pointer"
                      aria-label={`Toggle cart for ${item.name}`}
                    >
                      {item.checked ? (
                        <CheckSquare className="w-4 h-4" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-500" />
                      )}
                    </button>
                  </td>
                  <td className="py-1.5 px-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {item.imageUrl && (
                        <img loading="lazy" decoding="async"
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-6 h-6 rounded-md object-cover border border-white/10 shrink-0"
                        />
                      )}
                      {isEditingName ? (
                        <input
                          autoFocus
                          value={editingNameDraft}
                          onChange={(e) => setEditingNameDraft(e.target.value)}
                          onBlur={() => commitInlineName(item)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitInlineName(item);
                            if (e.key === 'Escape') setEditingNameId(null);
                          }}
                          className="flex-1 min-w-0 px-2 py-0.5 rounded-lg bg-orbit-bg border border-emerald-500/50 text-xs text-white focus:outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNameId(item.id);
                            setEditingNameDraft(item.name);
                          }}
                          title="Click to rename inline"
                          className={`text-left font-semibold truncate cursor-text hover:underline decoration-white/25 ${
                            item.checked ? 'line-through text-slate-400' : 'text-white'
                          }`}
                        >
                          {item.name}
                        </button>
                      )}
                      {isMaster && (
                        <span title="Saved in Master List" className="text-amber-400 shrink-0">
                          <Star className="w-3 h-3 fill-amber-400/40" />
                        </span>
                      )}
                    </div>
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
                          onInlinePatch(item.id, {
                            qtyValue: nextVal,
                            qtyUnit: pq.qtyUnit,
                            qty: formatQuantifiedQty(nextVal, pq.qtyUnit),
                          });
                        }}
                        placeholder="—"
                        aria-label={`Quantity for ${item.name}`}
                        className="w-16 px-2 py-1 rounded-lg bg-transparent hover:bg-orbit-bg focus:bg-orbit-bg border border-transparent hover:border-white/10 focus:border-emerald-500/50 text-xs font-mono-num text-slate-200 focus:outline-none"
                      />
                      <select
                        value={pq.qtyUnit}
                        onChange={(e) => {
                          const nextUnit = e.target.value as GroceryQtyUnit;
                          onInlinePatch(item.id, {
                            qtyValue: pq.qtyValue,
                            qtyUnit: nextUnit,
                            qty: formatQuantifiedQty(pq.qtyValue, nextUnit),
                          });
                        }}
                        aria-label={`Unit for ${item.name}`}
                        className="w-16 px-1 py-1 rounded-lg bg-transparent hover:bg-orbit-bg focus:bg-orbit-bg border border-transparent hover:border-white/10 focus:border-emerald-500/50 text-[11px] text-slate-300 cursor-pointer focus:outline-none"
                      >
                        {GROCERY_QTY_UNITS.map((u) => (
                          <option key={u.value || 'none'} value={u.value} className="bg-orbit-bg text-slate-100">
                            {u.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>
                  <td className="py-1.5 px-2">
                    <div className="flex items-center gap-0.5">
                      <span className="text-[10px] text-slate-500">{getCurrencySymbol()}</span>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={item.estPrice ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value;
                          const nextPrice = raw === '' ? undefined : Number(raw);
                          onInlinePatch(item.id, {
                            estPrice: nextPrice && nextPrice > 0 ? nextPrice : undefined,
                          });
                        }}
                        placeholder="—"
                        aria-label={`Price for ${item.name}`}
                        className="w-16 px-1.5 py-1 rounded-lg bg-transparent hover:bg-orbit-bg focus:bg-orbit-bg border border-transparent hover:border-white/10 focus:border-emerald-500/50 text-xs font-mono-num text-emerald-300 focus:outline-none"
                      />
                    </div>
                  </td>
                  <td className="py-1.5 px-2">
                    <select
                      value={item.category}
                      onChange={(e) => onInlinePatch(item.id, { category: e.target.value as GroceryCategory })}
                      aria-label={`Category for ${item.name}`}
                      className="w-full px-1.5 py-1 rounded-lg bg-transparent hover:bg-orbit-bg focus:bg-orbit-bg border border-transparent hover:border-white/10 text-xs text-slate-300 cursor-pointer focus:outline-none"
                    >
                      {GROCERY_CATS.map((c) => (
                        <option key={c} value={c} className="bg-orbit-bg text-slate-100">
                          {c}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-1.5 px-2">
                    <select
                      value={item.stockStatus}
                      onChange={(e) =>
                        onInlinePatch(item.id, {
                          stockStatus: e.target.value as PantryStockStatus,
                          lastCheckedOn: todayIsoDate(),
                        })
                      }
                      aria-label={`Status for ${item.name}`}
                      className={`px-2 py-0.5 rounded-lg border text-[10px] font-semibold cursor-pointer ${STOCK_META[item.stockStatus].cls}`}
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
                      value={item.lastCheckedOn || ''}
                      onChange={(e) => onInlinePatch(item.id, { lastCheckedOn: e.target.value || undefined })}
                      aria-label={`Last checked date for ${item.name}`}
                      className="w-full px-1.5 py-1 rounded-lg bg-transparent hover:bg-orbit-bg focus:bg-orbit-bg border border-transparent hover:border-white/10 text-[11px] font-mono-num text-slate-400 cursor-pointer focus:outline-none"
                    />
                  </td>
                  <td className="py-1.5 px-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onAddToMaster([item])}
                        className={`p-1 rounded-lg hover:bg-white/8 cursor-pointer ${
                          isMaster ? 'text-amber-400' : 'text-slate-500 hover:text-amber-300'
                        }`}
                        title={isMaster ? 'Update in Master List' : 'Add to Master List'}
                      >
                        <Star className={`w-3.5 h-3.5 ${isMaster ? 'fill-amber-400/35' : ''}`} />
                      </button>
                      {item.link && (
                        <a
                          href={item.link}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-indigo-300"
                          title="Open store link"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => onStartEdit(item)}
                        className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer"
                        title="Edit price / store link"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(item.id)}
                        className="p-1 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
};
