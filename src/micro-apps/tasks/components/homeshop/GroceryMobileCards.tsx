import React from 'react';
import {
  CheckSquare,
  ExternalLink,
  Pencil,
  Square,
  Star,
  Trash2,
} from 'lucide-react';
import { getCurrencySymbol } from '../../../../core/currency';
import type {
  GroceryPantryItem,
  GroceryQtyUnit,
  PantryStockStatus,
} from '../../types';
import { STOCK_META, STOCK_ORDER } from './homeShopMeta';
import {
  GROCERY_QTY_UNITS,
  formatQuantifiedQty,
  normalizeGroceryKey,
  parseQuantifiedQty,
  todayIsoDate,
} from './groceryMaster';

interface GroceryMobileCardsProps {
  items: GroceryPantryItem[];
  masterKeySet: Set<string>;
  onInlinePatch: (id: string, patch: Partial<GroceryPantryItem>) => void;
  onAddToMaster: (items: GroceryPantryItem[]) => void;
  onStartEdit: (item: GroceryPantryItem) => void;
  onDelete: (id: string) => void;
  onResetFilters?: () => void;
}

const getQtyParts = (item: GroceryPantryItem) =>
  item.qtyValue !== undefined || item.qtyUnit !== undefined
    ? { qtyValue: item.qtyValue, qtyUnit: item.qtyUnit || ('' as GroceryQtyUnit) }
    : parseQuantifiedQty(item.qty);

export const GroceryMobileCards: React.FC<GroceryMobileCardsProps> = ({
  items,
  masterKeySet,
  onInlinePatch,
  onAddToMaster,
  onStartEdit,
  onDelete,
  onResetFilters,
}) => {
  if (items.length === 0) {
    return (
      <div className="p-8 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-400 space-y-2.5">
        <p>No items match the current filter.</p>
        {onResetFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="orbit-tap px-4 py-2 rounded-xl bg-white/8 hover:bg-white/12 text-slate-200 font-semibold text-xs cursor-pointer"
          >
            Reset Filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-1.5 pb-20 sm:pb-0">
      {items.map((item) => {
        const isMaster = masterKeySet.has(normalizeGroceryKey(item.name));
        const { qtyValue, qtyUnit } = getQtyParts(item);

        return (
          <div
            key={item.id}
            className={`p-2 rounded-xl border transition space-y-1.5 ${
              item.checked
                ? 'bg-emerald-500/10 border-emerald-500/35'
                : 'bg-orbit-card border-white/10'
            }`}
          >
            {/* Row 1: Compact Check + Title + inline actions */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onInlinePatch(item.id, { checked: !item.checked })}
                aria-label={item.checked ? `Uncheck ${item.name}` : `Check ${item.name}`}
                className="orbit-tap w-8 h-8 -ml-0.5 rounded-lg flex items-center justify-center shrink-0 cursor-pointer"
              >
                {item.checked ? (
                  <CheckSquare className="w-5 h-5 text-emerald-400" />
                ) : (
                  <Square className="w-5 h-5 text-slate-500" />
                )}
              </button>

              {item.imageUrl && (
                <img
                  loading="lazy"
                  decoding="async"
                  src={item.imageUrl}
                  alt={item.name}
                  className="w-7 h-7 rounded-lg object-cover border border-white/10 shrink-0"
                />
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 min-w-0">
                  <span
                    className={`text-[13px] font-bold leading-tight truncate ${
                      item.checked ? 'line-through text-slate-400' : 'text-white'
                    }`}
                  >
                    {item.name}
                  </span>
                  {item.link && item.link.startsWith('http') && (
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open link for ${item.name}`}
                      className="text-cyan-400 shrink-0"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <div className="flex items-center gap-1 text-[10px] text-slate-400 truncate">
                  <span>{item.category}</span>
                  {isMaster && (
                    <span className="inline-flex items-center gap-0.5 text-amber-300 font-semibold">
                      <Star className="w-2.5 h-2.5 fill-amber-400/50" /> Master
                    </span>
                  )}
                  {item.lastCheckedOn && (
                    <span className="font-mono-num text-slate-500">· {item.lastCheckedOn}</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onAddToMaster([item])}
                  aria-label={`Add ${item.name} to Master List`}
                  className={`orbit-tap w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                    isMaster ? 'text-amber-300 bg-amber-500/10' : 'text-slate-400 hover:bg-white/8'
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 ${isMaster ? 'fill-amber-400/40' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => onStartEdit(item)}
                  aria-label={`Edit ${item.name}`}
                  className="orbit-tap w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:bg-white/8 hover:text-white cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(item.id)}
                  aria-label={`Delete ${item.name}`}
                  className="orbit-tap w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:bg-rose-500/10 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Row 2: Single compact inline strip — Qty · Unit · Price · Status */}
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                aria-label={`${item.name} quantity`}
                value={qtyValue ?? ''}
                onChange={(e) => {
                  const raw = e.target.value;
                  const nextVal = raw === '' ? undefined : Number(raw);
                  const nextQty = formatQuantifiedQty(nextVal, qtyUnit, '');
                  onInlinePatch(item.id, {
                    qtyValue: nextVal !== undefined && Number.isFinite(nextVal) ? nextVal : undefined,
                    qtyUnit,
                    qty: nextQty,
                  });
                }}
                placeholder="Qty"
                className="w-[54px] h-8 px-2 rounded-lg bg-orbit-bg border border-white/10 text-[11px] text-white font-mono-num focus:outline-none focus:border-emerald-500/50 shrink-0"
              />

              <select
                aria-label={`${item.name} unit`}
                value={qtyUnit}
                onChange={(e) => {
                  const nextUnit = e.target.value as GroceryQtyUnit;
                  const nextQty = formatQuantifiedQty(qtyValue, nextUnit, item.qty);
                  onInlinePatch(item.id, { qtyUnit: nextUnit, qty: nextQty });
                }}
                className="w-[62px] h-8 px-1.5 rounded-lg bg-orbit-bg border border-white/10 text-[11px] text-slate-200 focus:outline-none focus:border-emerald-500/50 shrink-0"
              >
                {GROCERY_QTY_UNITS.map((u) => (
                  <option key={u.value || 'none'} value={u.value} className="bg-orbit-card">
                    {u.label}
                  </option>
                ))}
              </select>

              <div className="relative w-[68px] shrink-0">
                <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-500 pointer-events-none">
                  {getCurrencySymbol()}
                </span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  aria-label={`${item.name} price`}
                  value={item.estPrice ?? ''}
                  onChange={(e) => {
                    const raw = e.target.value;
                    onInlinePatch(item.id, {
                      estPrice: raw === '' ? undefined : Number(raw),
                    });
                  }}
                  placeholder="0"
                  className="w-full h-8 pl-4 pr-1.5 rounded-lg bg-orbit-bg border border-white/10 text-[11px] text-white font-mono-num focus:outline-none focus:border-emerald-500/50"
                />
              </div>

              <select
                value={item.stockStatus}
                aria-label={`${item.name} pantry status`}
                onChange={(e) =>
                  onInlinePatch(item.id, {
                    stockStatus: e.target.value as PantryStockStatus,
                    lastCheckedOn: todayIsoDate(),
                  })
                }
                className={`flex-1 min-w-0 h-8 px-2 rounded-lg border text-[11px] font-semibold cursor-pointer truncate ${STOCK_META[item.stockStatus].cls}`}
              >
                {STOCK_ORDER.map((st) => (
                  <option key={st} value={st} className="bg-orbit-card text-slate-100">
                    {STOCK_META[st].label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        );
      })}
    </div>
  );
};
