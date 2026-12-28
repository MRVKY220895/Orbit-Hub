import React, { useRef, useState } from 'react';
import {
  Camera,
  Check,
  ClipboardPaste,
  Loader2,
  Plus,
  ShoppingBasket,
  Trash2,
} from 'lucide-react';
import { getCurrencySymbol } from '../../../../core/currency';
import { compressImageFileToDataUrl } from '../../../../core/imageCompress';
import type { GroceryPantryItem } from '../../../tasks/types';
import {
  BILL_QTY_UNITS,
  computeItemsTotal,
  guessGroceryCategoryFromName,
  makeLineItemId,
  parsePlainTextBillRows,
  pullPendingGroceryToLineItems,
  scanBillImageWithGemini,
} from '../../billItems';
import { formatINR } from '../../store';
import type { LineItemQtyUnit, TransactionLineItem } from '../../types';

interface TransactionItemsEditorProps {
  profileId?: string;
  items: TransactionLineItem[];
  pantrySuggestions: GroceryPantryItem[];
  enteredAmount: number;
  syncToGrocery: boolean;
  onChangeItems: (next: TransactionLineItem[]) => void;
  onApplyTotalToAmount: (total: number) => void;
  onChangeSyncToGrocery: (next: boolean) => void;
  onScannedMeta?: (meta: { merchant?: string; date?: string }) => void;
}

export const TransactionItemsEditor: React.FC<TransactionItemsEditorProps> = ({
  profileId,
  items,
  pantrySuggestions,
  enteredAmount,
  syncToGrocery,
  onChangeItems,
  onApplyTotalToAmount,
  onChangeSyncToGrocery,
  onScannedMeta,
}) => {
  const [scanning, setScanning] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; msg: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const itemsTotal = computeItemsTotal(items);
  const sym = getCurrencySymbol();
  const diff = Math.round((enteredAmount - itemsTotal) * 100) / 100;

  const updateRow = (id: string, patch: Partial<TransactionLineItem>) => {
    onChangeItems(
      items.map((row) => {
        if (row.id !== id) return row;
        const merged = { ...row, ...patch };
        if ('name' in patch && typeof patch.name === 'string') {
          // Auto-fill category & last known price when selecting an exact Grocery Pantry match
          const hit = pantrySuggestions.find(
            (g) => g.name.trim().toLowerCase() === patch.name!.trim().toLowerCase()
          );
          if (hit) {
            merged.groceryItemId = hit.id;
            merged.groceryCategory = hit.category;
            if (!merged.price && hit.estPrice && hit.estPrice > 0) merged.price = hit.estPrice;
            if (!merged.qtyValue && hit.qtyValue) {
              merged.qtyValue = hit.qtyValue;
              merged.qtyUnit = hit.qtyUnit;
              merged.qty = hit.qty;
            }
          } else {
            merged.groceryCategory = guessGroceryCategoryFromName(patch.name);
          }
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

  const addEmptyRow = () => {
    onChangeItems([
      ...items,
      { id: makeLineItemId(), name: '', qtyValue: undefined, qtyUnit: 'kg', price: 0 },
    ]);
  };

  const removeRow = (id: string) => {
    onChangeItems(items.filter((r) => r.id !== id));
  };

  const handleScanFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setScanning(true);
    setFeedback(null);
    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxDim: 1280,
        quality: 0.82,
        preferWebP: false,
      });
      const res = await scanBillImageWithGemini(compressed.dataUrl);
      const next = [...items.filter((r) => r.name.trim() || r.price > 0), ...res.items];
      onChangeItems(next);
      onScannedMeta?.({ merchant: res.merchant, date: res.date });
      const sum = computeItemsTotal(next);
      if (sum > 0 && enteredAmount <= 0) onApplyTotalToAmount(sum);
      else if (res.total && res.total > 0 && enteredAmount <= 0) onApplyTotalToAmount(res.total);
      setFeedback({
        tone: 'ok',
        msg: `Scanned ${res.items.length} item${res.items.length === 1 ? '' : 's'}${res.merchant ? ` from ${res.merchant}` : ''}`,
      });
    } catch (err) {
      setFeedback({
        tone: 'err',
        msg: err instanceof Error ? err.message : 'Could not scan bill photo.',
      });
    } finally {
      setScanning(false);
    }
  };

  const handleParseText = () => {
    const parsed = parsePlainTextBillRows(pasteText);
    if (parsed.length === 0) {
      setFeedback({ tone: 'err', msg: 'No items found. Try one per line, e.g. "Tomato 1kg 60".' });
      return;
    }
    const next = [...items.filter((r) => r.name.trim() || r.price > 0), ...parsed];
    onChangeItems(next);
    const sum = computeItemsTotal(next);
    if (sum > 0 && enteredAmount <= 0) onApplyTotalToAmount(sum);
    setPasteText('');
    setPasteOpen(false);
    setFeedback({ tone: 'ok', msg: `Added ${parsed.length} item${parsed.length === 1 ? '' : 's'} from text` });
  };

  const handlePullGrocery = async () => {
    if (!profileId) return;
    setFeedback(null);
    const pulled = await pullPendingGroceryToLineItems(profileId);
    if (pulled.length === 0) {
      setFeedback({ tone: 'err', msg: 'No checked or low-stock items found in Life Desk → Grocery.' });
      return;
    }
    const existingKeys = new Set(items.map((r) => r.name.trim().toLowerCase()));
    const fresh = pulled.filter((p) => !existingKeys.has(p.name.trim().toLowerCase()));
    if (fresh.length === 0) {
      setFeedback({ tone: 'ok', msg: 'All pending Grocery items are already in your rows.' });
      return;
    }
    const next = [...items.filter((r) => r.name.trim() || r.price > 0), ...fresh];
    onChangeItems(next);
    onChangeSyncToGrocery(true);
    setFeedback({ tone: 'ok', msg: `Pulled ${fresh.length} item${fresh.length === 1 ? '' : 's'} from Grocery` });
  };

  return (
    <div className="rounded-xl bg-orbit-bg border border-white/10 p-3 space-y-2.5 orbit-enter-card">
      <datalist id="orbit-grocery-suggestions">
        {pantrySuggestions.map((g) => (
          <option key={g.id} value={g.name}>
            {g.qty || ''}{g.estPrice ? ` · ${sym}${g.estPrice}` : ''}
          </option>
        ))}
      </datalist>

      {/* Action toolbar */}
      <div className="flex flex-wrap items-center gap-1.5">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => void handleScanFile(e)}
        />
        <button
          type="button"
          disabled={scanning}
          onClick={() => fileRef.current?.click()}
          className="orbit-tap inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[11px] font-bold text-emerald-300 cursor-pointer disabled:opacity-60"
        >
          {scanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
          <span>{scanning ? 'Scanning...' : 'Scan Bill'}</span>
        </button>

        <button
          type="button"
          onClick={() => setPasteOpen((v) => !v)}
          className={`orbit-tap inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
            pasteOpen
              ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-300'
              : 'bg-orbit-card border-white/10 text-slate-300 hover:text-white'
          }`}
        >
          <ClipboardPaste className="w-3.5 h-3.5" />
          <span>Paste Text</span>
        </button>

        {profileId && (
          <button
            type="button"
            onClick={() => void handlePullGrocery()}
            className="orbit-tap inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 hover:border-amber-500/40 text-[11px] font-semibold text-amber-300 cursor-pointer"
          >
            <ShoppingBasket className="w-3.5 h-3.5" />
            <span>From Grocery</span>
          </button>
        )}

        <button
          type="button"
          onClick={addEmptyRow}
          className="orbit-tap ml-auto inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-[11px] font-semibold text-slate-200 cursor-pointer"
        >
          <Plus className="w-3 h-3" /> Add Row
        </button>
      </div>

      {/* Offline text bill paste drawer */}
      {pasteOpen && (
        <div className="p-2.5 rounded-lg bg-orbit-card border border-indigo-500/30 space-y-2">
          <textarea
            rows={3}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={'One item per line (works offline):\nTomato 1kg 60\nOnion - 2 kg - 90\nCarrot 500g 45'}
            className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none resize-none"
          />
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setPasteOpen(false)}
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

      {feedback && (
        <p
          className={`text-[11px] px-2.5 py-1.5 rounded-lg border ${
            feedback.tone === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
          }`}
        >
          {feedback.msg}
        </p>
      )}

      {/* Column hints on sm+ */}
      {items.length > 0 && (
        <div className="space-y-1.5">
          <div className="hidden sm:grid grid-cols-12 gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <span className="col-span-5">Item</span>
            <span className="col-span-4">Qty</span>
            <span className="col-span-2 text-right">Price ({sym})</span>
            <span className="col-span-1" />
          </div>

          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
            {items.map((row) => (
              <div
                key={row.id}
                className="grid grid-cols-12 gap-1.5 items-center p-1.5 sm:p-1 rounded-lg bg-orbit-card border border-white/6"
              >
                <input
                  type="text"
                  list="orbit-grocery-suggestions"
                  aria-label="Item name"
                  placeholder="e.g. Tomato"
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
        </div>
      )}

      {items.length === 0 && (
        <p className="text-[11px] text-slate-500 text-center py-2">
          Add bought items manually, scan a bill photo, paste SMS/WhatsApp text, or pull pending Grocery items.
        </p>
      )}

      {/* Smart Total Sync + Grocery Pantry Toggle */}
      {items.length > 0 && (
        <div className="pt-2 border-t border-white/8 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-mono-num text-slate-300">
              Items Total: <strong className="text-white">{formatINR(itemsTotal)}</strong>
              {enteredAmount > 0 && Math.abs(diff) > 0.01 && (
                <span className={`ml-1.5 ${diff > 0 ? 'text-amber-300' : 'text-rose-400'}`}>
                  ({diff > 0 ? `${formatINR(diff)} unitemized` : `${formatINR(Math.abs(diff))} over amount`})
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

          {profileId && (
            <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={syncToGrocery}
                onChange={(e) => onChangeSyncToGrocery(e.target.checked)}
                className="w-3.5 h-3.5 accent-emerald-500 rounded"
              />
              <span>
                Sync to <strong className="text-white">Life Desk → Grocery</strong> (mark bought items In Stock &amp; update prices)
              </span>
            </label>
          )}
        </div>
      )}
    </div>
  );
};
