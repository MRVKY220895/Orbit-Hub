import React, { useMemo, useRef, useState } from 'react';
import { Upload, FileSpreadsheet, Star, X, Layers, Sparkles } from 'lucide-react';
import type { GroceryPantryItem } from '../../types';
import {
  DEFAULT_MASTER_GROCERY_SEED,
  STOCK_META,
  parseGroceryMasterSheetText,
  seedToGroceryItems,
} from './groceryMaster';

export type GroceryImportMode = 'merge_pantry' | 'add_to_master_and_pantry' | 'set_as_master';

interface GroceryMasterImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmImport: (
    items: GroceryPantryItem[],
    mode: GroceryImportMode,
    options: { replacePantryWithMaster: boolean; resetStatusesOnApply: boolean }
  ) => void;
}

export const GroceryMasterImportModal: React.FC<GroceryMasterImportModalProps> = ({
  isOpen,
  onClose,
  onConfirmImport,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [rawText, setRawText] = useState('');
  const [replacePantryWithMaster, setReplacePantryWithMaster] = useState(true);
  const [resetStatusesOnApply, setResetStatusesOnApply] = useState(false);

  const parsed = useMemo(() => parseGroceryMasterSheetText(rawText), [rawText]);
  const foodCount = useMemo(() => parsed.filter((i) => i.category === 'Food').length, [parsed]);
  const nonFoodCount = useMemo(() => parsed.filter((i) => i.category === 'Non Food').length, [parsed]);

  if (!isOpen) return null;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawText(text);
    e.target.value = '';
  };

  const handleLoadStarter = () => {
    const rows = [
      'Item\tQuantity\tCategory\tPantry Status\tLast checked on',
      ...DEFAULT_MASTER_GROCERY_SEED.map(
        (r) => `${r.name}\t${r.qty}\t${r.category}\t${STOCK_META[r.stockStatus].label}\t${r.lastCheckedOn || ''}`
      ),
    ];
    setRawText(rows.join('\n'));
  };

  const runImport = (mode: GroceryImportMode) => {
    const items = parsed.length > 0 ? parsed : seedToGroceryItems();
    onConfirmImport(items, mode, { replacePantryWithMaster, resetStatusesOnApply });
    setRawText('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Import Grocery Master Sheet"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl bg-orbit-card border border-white/12 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="text-sm font-extrabold text-white">
                Import / Set Grocery Master Sheet
              </h3>
              <p className="text-[11px] text-slate-400">
                Upload CSV/TSV or paste directly from Excel / Google Sheets (Item · Quantity · Category · Pantry Status · Last checked on)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/35 text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" /> Choose CSV / TSV File
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values"
              onChange={handleFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={handleLoadStarter}
              className="px-3 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-indigo-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" /> Load 63-Item Starter Master
            </button>
            {rawText && (
              <button
                type="button"
                onClick={() => setRawText('')}
                className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-slate-400 cursor-pointer ml-auto"
              >
                Clear
              </button>
            )}
          </div>

          <textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            rows={6}
            placeholder={'Item\tQuantity\tCategory\tPantry Status\tLast checked on\nUlutham parupu\t5KG\tFood\tNeed to check\t\nPril\t3Ltr\tNon Food\tNeed to check\t'}
            className="w-full px-3 py-2.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/50"
          />

          {parsed.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-emerald-300">
                  Preview: {parsed.length} unique item(s) detected
                  {foodCount > 0 ? ` · ${foodCount} Food` : ''}
                  {nonFoodCount > 0 ? ` · ${nonFoodCount} Non Food` : ''}
                </span>
                <span className="text-slate-400">Blank quantities are preserved as-is</span>
              </div>
              <div className="max-h-52 overflow-auto rounded-xl border border-white/10 bg-orbit-bg">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="sticky top-0 bg-orbit-sidebar border-b border-white/10 text-[10px] uppercase text-slate-300">
                    <tr>
                      <th className="py-2 px-3">Item</th>
                      <th className="py-2 px-2">Quantity</th>
                      <th className="py-2 px-2">Category</th>
                      <th className="py-2 px-2">Pantry Status</th>
                      <th className="py-2 px-2">Last checked on</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {parsed.slice(0, 80).map((it, idx) => (
                      <tr key={`${it.name}-${idx}`}>
                        <td className="py-1.5 px-3 text-white font-semibold">{it.name}</td>
                        <td className="py-1.5 px-2 font-mono text-slate-300">{it.qty || '—'}</td>
                        <td className="py-1.5 px-2 text-slate-300">{it.category}</td>
                        <td className="py-1.5 px-2">
                          <span className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${STOCK_META[it.stockStatus].cls}`}>
                            {STOCK_META[it.stockStatus].label}
                          </span>
                        </td>
                        <td className="py-1.5 px-2 font-mono text-slate-400">{it.lastCheckedOn || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="p-3 rounded-xl bg-orbit-bg border border-white/8 flex flex-wrap items-center gap-4 text-[11px] text-slate-300">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={replacePantryWithMaster}
                onChange={(e) => setReplacePantryWithMaster(e.target.checked)}
                className="accent-emerald-500"
              />
              When setting as Master Sheet, also replace current Pantry list
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={resetStatusesOnApply}
                onChange={(e) => setResetStatusesOnApply(e.target.checked)}
                className="accent-emerald-500"
              />
              Reset statuses to “Need to check”
            </label>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-white/8 bg-orbit-sidebar flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={parsed.length === 0}
            onClick={() => runImport('merge_pantry')}
            className="px-3 py-2 rounded-xl bg-white/8 hover:bg-white/15 disabled:opacity-40 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            Merge into Pantry Only
          </button>
          <button
            type="button"
            disabled={parsed.length === 0}
            onClick={() => runImport('add_to_master_and_pantry')}
            className="px-3 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 disabled:opacity-40 border border-indigo-500/35 text-xs font-bold text-indigo-300 flex items-center gap-1.5 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" /> Add to Master &amp; Pantry
          </button>
          <button
            type="button"
            disabled={parsed.length === 0}
            onClick={() => runImport('set_as_master')}
            className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-xs font-extrabold text-slate-950 flex items-center gap-1.5 cursor-pointer"
          >
            <Star className="w-3.5 h-3.5" /> Set as Master Sheet
          </button>
        </div>
      </div>
    </div>
  );
};
