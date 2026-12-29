import React, { useMemo, useState } from 'react';
import { Camera, Check, Loader2, Trash2, Upload, X } from 'lucide-react';
import { compressImageFileToDataUrl } from '../../../../core/imageCompress';
import type { GroceryCategory, GroceryPantryItem } from '../../types';
import { scanPantryPhotoWithGemini, type DetectedPantryItem } from './photoToPantry';

interface PhotoToPantryModalProps {
  existingItems: GroceryPantryItem[];
  onClose: () => void;
  onApply: (items: DetectedPantryItem[]) => void;
}

const CATS: GroceryCategory[] = [
  'Produce',
  'Dairy & Eggs',
  'Grains & Staples',
  'Spices & Oils',
  'Snacks & Drinks',
  'Food',
  'Cleaning & Home',
  'Personal Care',
  'Non Food',
  'Other',
];

export const PhotoToPantryModal: React.FC<PhotoToPantryModalProps> = ({
  existingItems,
  onClose,
  onApply,
}) => {
  const [preview, setPreview] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<DetectedPantryItem[]>([]);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());

  const selected = useMemo(() => items.filter((i) => checkedIds.has(i.id)), [items, checkedIds]);

  const handleFile = async (file?: File) => {
    if (!file) return;
    setError(null);
    setItems([]);
    setScanning(true);
    try {
      const compressed = await compressImageFileToDataUrl(file, { maxDim: 1024, quality: 0.78 });
      setPreview(compressed.dataUrl);
      const res = await scanPantryPhotoWithGemini(compressed.dataUrl, existingItems);
      if (res.error) {
        setError(res.error);
      } else {
        setItems(res.items);
        setCheckedIds(new Set(res.items.map((i) => i.id)));
      }
    } catch {
      setError('Could not load that image. Please choose a valid photo.');
    } finally {
      setScanning(false);
    }
  };

  const toggle = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div
      className="orbit-sheet-fade fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Photo to Pantry Scanner"
        className="orbit-sheet-in w-full sm:max-w-lg max-h-[88dvh] flex flex-col rounded-t-[24px] sm:rounded-2xl bg-orbit-card border border-white/12 shadow-2xl overflow-hidden text-xs"
      >
        <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Camera className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white truncate">Photo to Pantry</h3>
              <p className="text-[10.5px] text-slate-400 truncate">
                Nothing is saved until you confirm detected items.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <label className="block p-4 rounded-2xl bg-orbit-bg border border-dashed border-white/15 hover:border-emerald-500/45 text-center space-y-1.5 cursor-pointer transition">
            <Upload className="w-5 h-5 text-emerald-400 mx-auto" />
            <div className="font-bold text-white">
              {preview ? 'Scan another fridge or shelf photo' : 'Snap or upload fridge / shelf photo'}
            </div>
            <div className="text-[11px] text-slate-400">
              Compressed on-device before Gemini Vision detection.
            </div>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </label>

          {preview && (
            <img
              src={preview}
              alt="Scanned pantry preview"
              className="max-h-36 mx-auto rounded-xl border border-white/10 object-cover"
            />
          )}

          {scanning && (
            <div className="flex items-center justify-center gap-2 py-4 text-cyan-300 font-semibold">
              <Loader2 className="w-4 h-4 animate-spin" /> Detecting pantry items...
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[11px]">
              {error}
            </div>
          )}

          {items.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="font-semibold">
                  Detected ({selected.length}/{items.length} selected)
                </span>
                <span className="text-emerald-400 font-semibold">Marks as In Stock</span>
              </div>

              <div className="space-y-1.5">
                {items.map((item) => {
                  const on = checkedIds.has(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`p-2 rounded-xl border flex flex-wrap items-center gap-2 ${
                        on ? 'bg-orbit-bg border-white/10' : 'bg-orbit-bg/40 border-white/5 opacity-60'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => toggle(item.id)}
                        className="accent-emerald-500 cursor-pointer shrink-0"
                      />
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x) => (x.id === item.id ? { ...x, name: e.target.value } : x))
                          )
                        }
                        className="flex-1 min-w-[110px] px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={item.qty}
                        placeholder="Qty"
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x) => (x.id === item.id ? { ...x, qty: e.target.value } : x))
                          )
                        }
                        className="w-20 px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-xs text-slate-200 font-mono-num"
                      />
                      <select
                        value={item.category}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x) =>
                              x.id === item.id ? { ...x, category: e.target.value as GroceryCategory } : x
                            )
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-slate-300"
                      >
                        {CATS.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setItems((prev) => prev.filter((x) => x.id !== item.id));
                          setCheckedIds((prev) => {
                            const next = new Set(prev);
                            next.delete(item.id);
                            return next;
                          });
                        }}
                        aria-label="Remove item"
                        className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      {item.matchedExistingId && (
                        <span className="w-full pl-6 text-[10px] text-emerald-400">
                          Updates existing item: {item.matchedExistingName}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-white/8 flex items-center justify-end gap-2 shrink-0 bg-orbit-sidebar/60">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-300 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={selected.length === 0 || scanning}
            onClick={() => onApply(selected)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer disabled:opacity-40"
          >
            <Check className="w-3.5 h-3.5" />
            Update Pantry Stock ({selected.length})
          </button>
        </div>
      </div>
    </div>
  );
};
