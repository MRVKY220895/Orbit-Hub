import React, { useState } from 'react';
import { ArrowLeft, FileDown, X } from 'lucide-react';
import type { RecipeItem } from '../../types';
import { DietMark, fmtScaledQty, parseStepItems, totalMins } from './mealMeta';
import { exportCookbookPdf, type CookbookPdfOptions } from './recipePdfExport';

interface RecipeCookbookPdfModalProps {
  recipes: RecipeItem[];
  filteredRecipes?: RecipeItem[];
  singleRecipe?: RecipeItem | null;
  creatorHandle?: string;
  isMobilePage?: boolean;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export const RecipeCookbookPdfModal: React.FC<RecipeCookbookPdfModalProps> = ({
  recipes,
  filteredRecipes,
  singleRecipe,
  creatorHandle = '',
  isMobilePage = false,
  onClose,
  onNotify,
}) => {
  const [scope, setScope] = useState<'single' | 'all' | 'filtered' | 'favorites'>(
    singleRecipe ? 'single' : 'all'
  );
  const [opts, setOpts] = useState<CookbookPdfOptions>({
    style: 'standard',
    includeCover: true,
    includeToc: true,
    includeTweaks: true,
    includeCredits: true,
    includeLinks: true,
    creatorHandle,
  });
  const [previewPage, setPreviewPage] = useState<1 | 2 | 3>(singleRecipe ? 3 : 1);
  const [busy, setBusy] = useState(false);

  const exportList =
    scope === 'single' && singleRecipe
      ? [singleRecipe]
      : scope === 'filtered' && filteredRecipes
      ? filteredRecipes
      : scope === 'favorites'
      ? recipes.filter((r) => (r.rating || 0) >= 4.5)
      : recipes;

  const handleExport = async () => {
    if (exportList.length === 0) {
      onNotify('No recipes match this export scope.');
      return;
    }
    setBusy(true);
    try {
      const mode = await exportCookbookPdf(exportList, opts);
      onNotify(
        mode === 'electron'
          ? `Exported ${exportList.length} recipe(s) to native A4 PDF!`
          : 'Opened print dialog — choose "Save as PDF".'
      );
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'PDF export failed');
    } finally {
      setBusy(false);
    }
  };

  const previewRec = exportList[0];

  const body = (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs items-start">
      <div className="space-y-3">
        {!singleRecipe && (
          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-400 block">Export Scope</span>
            <select
              value={scope}
              onChange={(e) => {
                setScope(e.target.value as typeof scope);
                setPreviewPage(1);
              }}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-white"
            >
              <option value="all">All Recipes ({recipes.length})</option>
              {filteredRecipes && (
                <option value="filtered">Current Filtered ({filteredRecipes.length})</option>
              )}
              <option value="favorites">
                Favorites 4.5★+ ({recipes.filter((r) => (r.rating || 0) >= 4.5).length})
              </option>
            </select>
          </div>
        )}

        <div className="space-y-1">
          <span className="text-[11px] font-semibold text-slate-400 block">Layout Style</span>
          <div className="grid grid-cols-3 gap-1.5 font-semibold">
            {(
              [
                ['standard', 'Standard'],
                ['binder', 'Binder'],
                ['booklet', 'Compact'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setOpts((p) => ({ ...p, style: k }))}
                className={`py-1.5 rounded-xl border cursor-pointer ${
                  opts.style === k
                    ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                    : 'bg-orbit-bg border-white/8 text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold text-slate-400 block">Include</span>
          {(
            [
              ['includeCover', 'Cover Page'],
              ['includeToc', 'Table of Contents'],
              ['includeTweaks', 'My Kitchen Tweaks'],
              ['includeCredits', '@creator Attribution'],
              ['includeLinks', 'Source Links'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 cursor-pointer text-slate-200">
              <input
                type="checkbox"
                checked={opts[key]}
                onChange={(e) => setOpts((p) => ({ ...p, [key]: e.target.checked }))}
                className="accent-emerald-500"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>

        {exportList.length > 1 && (
          <div className="flex items-center gap-1.5 pt-1">
            {(
              [
                [1, 'Cover'],
                [2, 'TOC'],
                [3, 'Recipe'],
              ] as const
            ).map(([p, label]) => (
              <button
                key={p}
                type="button"
                onClick={() => setPreviewPage(p)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                  previewPage === p
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-white/10 text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Live A4 Preview */}
      <div className="aspect-[210/297] w-full max-w-[230px] mx-auto rounded-2xl bg-orbit-bg border border-white/12 p-4 flex flex-col justify-between overflow-hidden shadow-lg">
        {previewPage === 1 && exportList.length > 1 ? (
          <>
            <div className="text-[10px] uppercase tracking-widest text-slate-500">
              Orbit Hub · Cookbook
            </div>
            <div className="space-y-1">
              <div className="text-lg font-extrabold text-white leading-tight">
                {opts.creatorHandle || 'My Kitchen'}
                <br />
                Recipe Collection
              </div>
              <div className="text-[11px] text-slate-400">
                {exportList.length} recipes · A4 Vector PDF
              </div>
            </div>
            <div className="text-[10px] text-slate-500 border-t border-white/8 pt-2">
              Tamil / ₹ / ★ Unicode ready
            </div>
          </>
        ) : previewPage === 2 && exportList.length > 1 ? (
          <div className="space-y-2 overflow-hidden">
            <div className="text-[10px] uppercase tracking-widest font-bold text-slate-400 border-b border-white/10 pb-1">
              Table of Contents
            </div>
            <div className="space-y-1.5 text-[10.5px]">
              {exportList.slice(0, 8).map((r, i) => (
                <div key={r.id} className="flex items-center justify-between gap-1 text-slate-200">
                  <span className="inline-flex items-center gap-1 truncate">
                    <DietMark diet={r.diet} />
                    <span className="truncate">{i + 1}. {r.name}</span>
                  </span>
                  <span className="text-slate-500 shrink-0">{totalMins(r)}m</span>
                </div>
              ))}
            </div>
          </div>
        ) : previewRec ? (
          <div className="space-y-2 overflow-hidden flex-1 flex flex-col">
            <div className="pb-1.5 border-b border-white/10">
              <div className="flex items-center gap-1.5">
                <DietMark diet={previewRec.diet} />
                <span className="font-bold text-white truncate">{previewRec.name}</span>
              </div>
              <div className="text-[10px] text-slate-400 font-mono-num">
                {previewRec.prepMins}m + {previewRec.cookMins || 0}m · {previewRec.servings}s
              </div>
            </div>
            <div className="space-y-0.5 text-[10px] text-slate-300">
              <div className="font-bold uppercase text-slate-500">Ingredients</div>
              {previewRec.ingredients.slice(0, 5).map((i, idx) => (
                <div key={idx} className="flex justify-between gap-1">
                  <span className="truncate">• {i.name}</span>
                  <span className="text-slate-400 shrink-0">{fmtScaledQty(i, 1)}</span>
                </div>
              ))}
            </div>
            <div className="space-y-0.5 text-[10px] text-slate-300">
              <div className="font-bold uppercase text-slate-500">Steps</div>
              {parseStepItems(previewRec)
                .slice(0, 2)
                .map((s, idx) => (
                  <div key={idx} className="line-clamp-2">
                    <strong>{idx + 1}.</strong> {s.text}
                  </div>
                ))}
            </div>
            {opts.includeTweaks && previewRec.myTweaks && (
              <div className="mt-auto p-1.5 rounded bg-orbit-card border border-white/8 text-[9.5px] italic text-slate-300">
                Tweak: {previewRec.myTweaks}
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );

  if (isMobilePage) {
    return (
      <div className="flex flex-col min-h-[70vh] rounded-2xl bg-orbit-card border border-white/8 overflow-hidden">
        <div className="px-3.5 py-3 border-b border-white/8 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </button>
          <span className="text-sm font-bold text-white">Export PDF</span>
          <span className="w-12" />
        </div>
        <div className="p-3.5 flex-1 overflow-y-auto">{body}</div>
        <div className="p-3 border-t border-white/8 bg-orbit-card">
          <button
            type="button"
            disabled={busy}
            onClick={handleExport}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" /> Export {exportList.length} Recipe PDF
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 orbit-sheet-fade">
      <div className="w-full sm:max-w-2xl max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-orbit-card border border-white/10 shadow-2xl overflow-hidden pb-safe orbit-enter-soft">
        <div className="sm:hidden flex justify-center pt-2 pb-1">
          <div className="w-9 h-1 rounded-full bg-white/20" aria-hidden="true" />
        </div>
        <div className="px-5 py-3.5 border-b border-white/8 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">
              {singleRecipe ? `Export PDF · ${singleRecipe.name}` : 'Export Cookbook PDF'}
            </h3>
            <p className="text-[11px] text-slate-400">
              Native vector A4 PDF (Electron printToPDF / browser Save as PDF)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export PDF modal"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center bg-white/5 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{body}</div>
        <div className="px-5 py-3 border-t border-white/8 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/5 text-xs font-semibold text-slate-300 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" /> Export {exportList.length} Recipe PDF
          </button>
        </div>
      </div>
    </div>
  );
};
