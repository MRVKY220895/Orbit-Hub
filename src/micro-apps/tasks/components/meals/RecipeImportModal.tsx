import React, { useState } from 'react';
import { ArrowLeft, CalendarPlus, FileUp, ImagePlus, Loader2, Sparkles, X } from 'lucide-react';
import { compressImageFileToDataUrl } from '../../../../core/imageCompress';
import type { RecipeItem } from '../../types';
import { DietMark, MealLogo } from './mealMeta';
import {
  cleanRecipeWithGemini,
  extractRecipeFromImageWithGemini,
  extractTextFromPdfFile,
  parseRecipeTextLocally,
  type ParsedRecipeDraft,
} from './recipeParser';

interface RecipeImportModalProps {
  existingRecipes: RecipeItem[];
  isMobilePage?: boolean;
  onSaveRecipe: (recipe: RecipeItem, addPrepReminder?: boolean) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

type ImportChannel = 'reel' | 'pdf' | 'photo' | 'text';

export const RecipeImportModal: React.FC<RecipeImportModalProps> = ({
  existingRecipes,
  isMobilePage = false,
  onSaveRecipe,
  onClose,
  onNotify,
}) => {
  const [channel, setChannel] = useState<ImportChannel>('reel');
  const [urlInput, setUrlInput] = useState('');
  const [rawText, setRawText] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [pdfFileName, setPdfFileName] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [draft, setDraft] = useState<ParsedRecipeDraft | null>(null);
  const [addPrepReminder, setAddPrepReminder] = useState(false);

  const duplicateHit = draft
    ? existingRecipes.find(
        (r) =>
          !r.deletedAt &&
          (r.name.toLowerCase() === draft.name.toLowerCase() ||
            (draft.link && r.link && r.link === draft.link))
      )
    : undefined;

  const handlePdfPick = async (file?: File | null) => {
    if (!file) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const text = await extractTextFromPdfFile(file);
      setPdfFileName(file.name);
      setRawText(text);
      const parsed = parseRecipeTextLocally(text);
      parsed.sourcePlatform = 'pdf';
      setDraft(parsed);
      onNotify(`Extracted ${parsed.ingredients.length} ingredients from ${file.name}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to extract PDF text');
    } finally {
      setBusy(false);
    }
  };

  const handlePhotoPick = async (file?: File | null) => {
    if (!file) return;
    try {
      const { dataUrl: compressed } = await compressImageFileToDataUrl(file, { maxDim: 960, quality: 0.8 });
      setPhotoDataUrl(compressed);
      setErrorMsg('');
    } catch {
      setErrorMsg('Could not compress selected image.');
    }
  };

  const handleParseLocal = () => {
    setErrorMsg('');
    if (!rawText.trim() && !urlInput.trim()) {
      setErrorMsg('Paste a Reel/Short caption, recipe notes, or upload a PDF first.');
      return;
    }
    const parsed = parseRecipeTextLocally(rawText, urlInput);
    if (channel === 'pdf') parsed.sourcePlatform = 'pdf';
    if (channel === 'text') parsed.sourcePlatform = 'manual';
    setDraft(parsed);
  };

  const handleParseGemini = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      const parsed =
        channel === 'photo' && photoDataUrl
          ? await extractRecipeFromImageWithGemini(photoDataUrl, urlInput)
          : await cleanRecipeWithGemini(rawText, urlInput);
      setDraft(parsed);
      onNotify('Structured with Gemini!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gemini extraction failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSave = () => {
    if (!draft) return;
    const now = new Date().toISOString();
    const item: RecipeItem = {
      id: `rec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: draft.name.trim() || 'Untitled Recipe',
      summary: draft.summary || undefined,
      servingNote: draft.servingNote || undefined,
      mealType: draft.mealType,
      diet: draft.diet,
      cuisine: draft.cuisine || undefined,
      prepMins: draft.prepMins,
      cookMins: draft.cookMins,
      servings: draft.servings,
      ingredients: draft.ingredients,
      stepItems: draft.stepItems,
      steps: draft.stepItems.map((s) => (s.title ? `${s.title}: ${s.text}` : s.text)).join('\n'),
      link: draft.link || undefined,
      sourcePlatform: draft.sourcePlatform,
      creatorHandle: draft.creatorHandle || undefined,
      imageUrl: photoDataUrl || undefined,
      cookCount: 0,
      updatedAt: now,
    };
    onSaveRecipe(item, addPrepReminder && draft.hasPrepAhead);
    onClose();
  };

  const content = (
    <div className="space-y-4 text-xs">
      {/* Channels */}
      <div className="grid grid-cols-4 gap-1.5 font-semibold">
        {(
          [
            ['reel', 'Reel / Short'],
            ['pdf', 'PDF'],
            ['photo', 'Photo'],
            ['text', 'Paste Text'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setChannel(k);
              setErrorMsg('');
            }}
            className={`py-2 px-1 rounded-xl border cursor-pointer transition text-[11px] ${
              channel === k
                ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-300'
                : 'bg-orbit-bg border-white/8 text-slate-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {channel === 'reel' && (
        <div className="space-y-2">
          <input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="YouTube Video / Short URL (works directly with Gemini!) or Reel / Blog URL"
            className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-white"
          />
          <textarea
            rows={5}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={'Optional for YouTube URLs with Gemini â€” paste transcript/caption for Instagram Reels or local Parse Free:\n\nChettinad Pepper Chicken by @madras.kitchen\nIngredients:\nChicken - 500g\nShallots - 150g\nSalt - to taste\nSteps:\n1. Roast pepper & fennel 2 min.\n2. Simmer chicken 15 min.'}
            className="w-full p-3 rounded-xl bg-orbit-bg border border-white/10 text-slate-200"
          />
        </div>
      )}

      {channel === 'pdf' && (
        <label className="block p-5 rounded-2xl bg-orbit-bg border border-dashed border-white/15 hover:border-emerald-500/40 text-center space-y-1.5 cursor-pointer">
          <FileUp className="w-6 h-6 text-emerald-400 mx-auto" />
          <div className="font-bold text-white">
            {pdfFileName ? `Loaded: ${pdfFileName}` : 'Choose Recipe PDF / e-Cookbook'}
          </div>
          <div className="text-[11px] text-slate-400">
            Extracted 100% locally via bundled pdfjs-dist â€” zero upload.
          </div>
          <input
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => handlePdfPick(e.target.files?.[0])}
          />
        </label>
      )}

      {channel === 'photo' && (
        <div className="space-y-2">
          <label className="block p-5 rounded-2xl bg-orbit-bg border border-dashed border-white/15 hover:border-emerald-500/40 text-center space-y-1.5 cursor-pointer">
            <ImagePlus className="w-6 h-6 text-emerald-400 mx-auto" />
            <div className="font-bold text-white">
              {photoDataUrl ? 'Recipe photo ready' : 'Upload Handwritten Note / Reel Screenshot'}
            </div>
            <div className="text-[11px] text-slate-400">
              Compressed locally and transcribed via your BYOK Gemini key.
            </div>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handlePhotoPick(e.target.files?.[0])}
            />
          </label>
          {photoDataUrl && (
            <img loading="lazy" decoding="async"
              src={photoDataUrl}
              alt="Recipe source preview"
              className="max-h-40 mx-auto rounded-xl border border-white/10"
            />
          )}
        </div>
      )}

      {channel === 'text' && (
        <textarea
          rows={6}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder={'Paste WhatsApp forward or Amma notes here...\n\nLemon Sevai\n2 cups sevai, 1 lemon, peanuts, salt as needed.\nTemper mustard, fry peanuts, turn off heat, squeeze lemon and toss.'}
          className="w-full p-3 rounded-xl bg-orbit-bg border border-white/10 text-slate-200"
        />
      )}

      {errorMsg && (
        <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[11px]">
          {errorMsg}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {channel !== 'photo' && (
          <button
            type="button"
            disabled={busy}
            onClick={handleParseLocal}
            className="flex-1 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-semibold cursor-pointer"
          >
            Parse Free (Local)
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={handleParseGemini}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/40 text-indigo-200 font-semibold cursor-pointer"
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          {channel === 'photo' ? 'Transcribe with Gemini' : 'Clean Up with Gemini'}
        </button>
      </div>

      {/* Draft Review */}
      {draft && (
        <div className="p-3.5 rounded-2xl bg-orbit-bg border border-emerald-500/30 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <DietMark diet={draft.diet} />
              <span className="font-bold text-white text-sm">{draft.name}</span>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              <MealLogo meal={draft.mealType} className="w-3 h-3" />
              {draft.mealType} Â· {draft.prepMins}m + {draft.cookMins}m Â· {draft.servings}s
            </span>
          </div>

          {draft.summary && (
            <p className="text-[11px] text-slate-300 leading-relaxed">{draft.summary}</p>
          )}

          {draft.creatorHandle && (
            <div className="text-[11px] text-slate-400">
              Credit saved: <strong className="text-slate-200">{draft.creatorHandle}</strong>
            </div>
          )}

          {duplicateHit && (
            <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px]">
              Similar recipe already exists (&ldquo;{duplicateHit.name}&rdquo;) â€” saving creates a new copy.
            </div>
          )}

          {draft.vibeQtyCount > 0 && (
            <div className="text-[11px] text-amber-300">
              {draft.vibeQtyCount} approximate quantity item{draft.vibeQtyCount > 1 ? 's' : ''} locked as non-scalable so 2Ã— never breaks.
            </div>
          )}

          {/* Phase-Grouped Ingredient Preview */}
          {(() => {
            const grouped = new Map<string, typeof draft.ingredients>();
            for (const i of draft.ingredients) {
              const g = i.group || 'Ingredients';
              const arr = grouped.get(g) || [];
              arr.push(i);
              grouped.set(g, arr);
            }
            return (
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {Array.from(grouped.entries()).map(([phase, list]) => (
                  <div key={phase} className="space-y-1">
                    {grouped.size > 1 || phase !== 'Ingredients' ? (
                      <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                        {phase}
                      </div>
                    ) : null}
                    <div className="flex flex-wrap gap-1">
                      {list.map((i, idx) => (
                        <span
                          key={idx}
                          className={`px-2 py-0.5 rounded-lg border text-[10.5px] ${
                            i.scalable === false && i.qty
                              ? 'border-amber-500/35 text-amber-300 bg-amber-500/8'
                              : 'border-white/8 text-slate-300 bg-orbit-card'
                          }`}
                        >
                          <strong className="text-white">{i.name}</strong>
                          {i.qty ? `: ${i.qty}` : ''}
                          {i.note ? <em className="text-slate-400"> ({i.note})</em> : null}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}

          <div className="text-[11px] text-slate-400">
            {draft.stepItems.length} step{draft.stepItems.length === 1 ? '' : 's'} extracted Â·{' '}
            {draft.stepItems.filter((s) => s.timerMins).length} step timer(s) auto-detected
          </div>

          {draft.servingNote && (
            <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-200 text-[11px]">
              <strong>Tip:</strong> {draft.servingNote}
            </div>
          )}

          {draft.hasPrepAhead && (
            <label className="flex items-center gap-2 pt-1 text-[11px] text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={addPrepReminder}
                onChange={(e) => setAddPrepReminder(e.target.checked)}
                className="accent-emerald-500"
              />
              <CalendarPlus className="w-3.5 h-3.5 text-amber-300" />
              <span>Add evening-before prep reminder (soak / marinate) to LifeDesk Calendar</span>
            </label>
          )}
        </div>
      )}
    </div>
  );

  if (isMobilePage) {
    return (
      <div className="flex flex-col min-h-[70vh] rounded-2xl bg-orbit-card border border-white/8 overflow-hidden">
        <div className="px-3.5 py-3 border-b border-white/8 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </button>
          <span className="text-sm font-bold text-white">Smart Import</span>
          <span className="w-12" />
        </div>
        <div className="p-3.5 flex-1 overflow-y-auto">{content}</div>
        <div className="p-3 border-t border-white/8 bg-orbit-card">
          <button
            type="button"
            disabled={!draft}
            onClick={handleSave}
            className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer"
          >
            Save to Recipes Vault
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-3xl bg-orbit-card border border-white/10 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/8 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">Smart Recipe Import</h3>
            <p className="text-[11px] text-slate-400">
              Reels/Shorts caption Â· Local PDF Â· Photo Vision Â· Raw Notes
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/5 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{content}</div>
        <div className="px-5 py-3 border-t border-white/8 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/5 text-xs font-semibold text-slate-300 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!draft}
            onClick={handleSave}
            className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer"
          >
            Save to Recipes Vault
          </button>
        </div>
      </div>
    </div>
  );
};
