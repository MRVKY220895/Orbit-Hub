import React, { useState } from 'react';
import { ArrowLeft, ImagePlus, Lock, Plus, Trash2, Unlock, X } from 'lucide-react';
import { compressImageFileToDataUrl } from '../../../../core/imageCompress';
import { orbitConfirm } from '../../../../shell/ConfirmDialog';
import type { RecipeIngredient, RecipeItem, RecipeQtyUnit, RecipeStepItem } from '../../types';
import {
  extractTimerMins,
  MEAL_TYPE_OPTIONS,
  parseIngredientQtyToken,
  parseStepItems,
  RECIPE_UNITS,
} from './mealMeta';

interface RecipeEditAllModalProps {
  recipe: RecipeItem;
  isMobilePage?: boolean;
  onSave: (next: RecipeItem) => void;
  onCancel: () => void;
  onNotify: (msg: string) => void;
}

export const RecipeEditAllModal: React.FC<RecipeEditAllModalProps> = ({
  recipe,
  isMobilePage = false,
  onSave,
  onCancel,
  onNotify,
}) => {
  const [name, setName] = useState(recipe.name);
  const [mealType, setMealType] = useState<RecipeItem['mealType']>(recipe.mealType);
  const [diet, setDiet] = useState<RecipeItem['diet']>(recipe.diet);
  const [cuisine, setCuisine] = useState(recipe.cuisine || '');
  const [prepMins, setPrepMins] = useState(String(recipe.prepMins || 0));
  const [cookMins, setCookMins] = useState(String(recipe.cookMins || 0));
  const [servings, setServings] = useState(String(recipe.servings || 2));
  const [rating, setRating] = useState(String(recipe.rating || ''));
  const [link, setLink] = useState(recipe.link || '');
  const [creatorHandle, setCreatorHandle] = useState(recipe.creatorHandle || '');
  const [myTweaks, setMyTweaks] = useState(recipe.myTweaks || '');
  const [imageUrl, setImageUrl] = useState(recipe.imageUrl || '');
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>(
    recipe.ingredients.length > 0 ? recipe.ingredients.map((i) => ({ ...i })) : [{ name: '', qty: '', scalable: true }]
  );
  const [steps, setSteps] = useState<RecipeStepItem[]>(() => {
    const parsed = parseStepItems(recipe);
    return parsed.length > 0 ? parsed.map((s) => ({ ...s })) : [{ text: '', timerMins: undefined }];
  });
  const [dirty, setDirty] = useState(false);

  const markDirty = () => {
    if (!dirty) setDirty(true);
  };

  const handleClose = async () => {
    if (dirty) {
      const ok = await orbitConfirm({
        title: 'Unsaved Changes',
        message: 'Discard unsaved edits to this recipe?',
        confirmLabel: 'Discard',
        tone: 'danger',
      });
      if (!ok) return;
    }
    onCancel();
  };

  const handlePhotoUpload = async (file?: File | null) => {
    if (!file) return;
    try {
      const { dataUrl } = await compressImageFileToDataUrl(file, { maxDim: 720, quality: 0.78 });
      setImageUrl(dataUrl);
      markDirty();
      onNotify('Photo attached & compressed');
    } catch {
      onNotify('Could not read image file');
    }
  };

  const updateIng = (idx: number, patch: Partial<RecipeIngredient>) => {
    markDirty();
    setIngredients((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        if (patch.qty !== undefined && patch.qtyValue === undefined) {
          const parsed = parseIngredientQtyToken(patch.qty);
          next.qtyValue = parsed.qtyValue;
          next.qtyUnit = parsed.qtyUnit || next.qtyUnit;
          if (patch.scalable === undefined) next.scalable = parsed.scalable;
        }
        return next;
      })
    );
  };

  const updateStep = (idx: number, patch: Partial<RecipeStepItem>) => {
    markDirty();
    setSteps((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        if (patch.text !== undefined && patch.timerMins === undefined && row.timerMins === undefined) {
          next.timerMins = extractTimerMins(patch.text);
        }
        return next;
      })
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      onNotify('Recipe name is required');
      return;
    }
    const cleanIngs = ingredients
      .map((i) => ({ ...i, name: i.name.trim(), qty: i.qty.trim() }))
      .filter((i) => i.name.length > 0);
    const cleanSteps = steps
      .map((s) => ({
        text: s.text.trim(),
        timerMins: s.timerMins && s.timerMins > 0 ? Math.round(s.timerMins) : undefined,
      }))
      .filter((s) => s.text.length > 0);

    const parsedRating = parseFloat(rating);
    const next: RecipeItem = {
      ...recipe,
      name: cleanName,
      mealType,
      diet,
      cuisine: cuisine.trim() || undefined,
      prepMins: Math.max(0, Math.round(Number(prepMins) || 0)),
      cookMins: Math.max(0, Math.round(Number(cookMins) || 0)),
      servings: Math.max(1, Math.round(Number(servings) || 1)),
      rating: Number.isFinite(parsedRating) ? Math.max(0, Math.min(5, parsedRating)) : undefined,
      link: link.trim() || undefined,
      creatorHandle: creatorHandle.trim() || undefined,
      myTweaks: myTweaks.trim() || undefined,
      imageUrl: imageUrl.trim() || undefined,
      ingredients: cleanIngs,
      stepItems: cleanSteps,
      steps: cleanSteps.map((s) => s.text).join('\n'),
      updatedAt: new Date().toISOString(),
    };
    onSave(next);
  };

  const body = (
    <form id="recipe-edit-all-form" onSubmit={handleSubmit} className="space-y-4 text-xs">
      <div className="space-y-2.5">
        <label className="block space-y-1">
          <span className="text-[11px] font-semibold text-slate-400">Recipe Name</span>
          <input
            value={name}
            onChange={(e) => { setName(e.target.value); markDirty(); }}
            className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-white font-semibold"
            required
          />
        </label>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Meal Type</span>
            <select
              value={mealType}
              onChange={(e) => { setMealType(e.target.value as RecipeItem['mealType']); markDirty(); }}
              className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-slate-200"
            >
              {MEAL_TYPE_OPTIONS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Diet</span>
            <select
              value={diet}
              onChange={(e) => { setDiet(e.target.value as RecipeItem['diet']); markDirty(); }}
              className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-slate-200"
            >
              <option value="veg">Veg</option>
              <option value="vegan">Vegan</option>
              <option value="egg">Egg</option>
              <option value="non-veg">Non-Veg</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Cuisine</span>
            <input
              value={cuisine}
              onChange={(e) => { setCuisine(e.target.value); markDirty(); }}
              placeholder="South Indian"
              className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Rating (0–5)</span>
            <input
              type="number"
              step="0.1"
              min="0"
              max="5"
              value={rating}
              onChange={(e) => { setRating(e.target.value); markDirty(); }}
              placeholder="4.5"
              className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-white font-mono-num"
            />
          </label>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Prep (m)</span>
            <input
              type="number"
              min="0"
              value={prepMins}
              onChange={(e) => { setPrepMins(e.target.value); markDirty(); }}
              className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-white font-mono-num"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Cook (m)</span>
            <input
              type="number"
              min="0"
              value={cookMins}
              onChange={(e) => { setCookMins(e.target.value); markDirty(); }}
              className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-white font-mono-num"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Servings</span>
            <input
              type="number"
              min="1"
              value={servings}
              onChange={(e) => { setServings(e.target.value); markDirty(); }}
              className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-white font-mono-num"
            />
          </label>
          <label className="col-span-2 sm:col-span-1 space-y-1">
            <span className="text-[11px] text-slate-400">Creator @</span>
            <input
              value={creatorHandle}
              onChange={(e) => { setCreatorHandle(e.target.value); markDirty(); }}
              placeholder="@creator"
              className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-white"
            />
          </label>
          <div className="space-y-1">
            <span className="text-[11px] text-slate-400 block">Photo</span>
            <label className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 cursor-pointer">
              <ImagePlus className="w-3.5 h-3.5" />
              <span>{imageUrl ? 'Change' : 'Add'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
              />
            </label>
          </div>
        </div>

        <label className="block space-y-1">
          <span className="text-[11px] text-slate-400">Source Link (Reel / Short / Blog)</span>
          <input
            value={link}
            onChange={(e) => { setLink(e.target.value); markDirty(); }}
            placeholder="https://instagram.com/reel/..."
            className="w-full px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-slate-200"
          />
        </label>
      </div>

      {/* Ingredients Rows */}
      <div className="space-y-2 pt-3 border-t border-white/8">
        <div className="flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-[11px] text-slate-400">
            Ingredients ({ingredients.length})
          </span>
          <button
            type="button"
            onClick={() => {
              markDirty();
              setIngredients((p) => [...p, { name: '', qty: '', scalable: true }]);
            }}
            className="inline-flex items-center gap-1 text-emerald-400 font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Row
          </button>
        </div>
        <div className="space-y-1.5">
          {ingredients.map((ing, idx) => (
            <div key={idx} className="flex items-center gap-1.5">
              <input
                value={ing.name}
                onChange={(e) => updateIng(idx, { name: e.target.value })}
                placeholder="Ingredient name"
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-white"
              />
              <input
                value={ing.qty}
                onChange={(e) => updateIng(idx, { qty: e.target.value })}
                placeholder="Qty (e.g. 250g)"
                className="w-24 px-2 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-slate-200 font-mono-num"
              />
              <select
                value={ing.qtyUnit || ''}
                onChange={(e) => updateIng(idx, { qtyUnit: e.target.value as RecipeQtyUnit })}
                className="hidden sm:block w-16 px-1.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-slate-300"
                title="Unit"
              >
                {RECIPE_UNITS.map((u) => (
                  <option key={u} value={u}>{u || '—'}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => updateIng(idx, { scalable: ing.scalable === false })}
                title={ing.scalable === false ? 'Locked (not scaled, e.g. to taste)' : 'Scalable with servings'}
                className={`p-1.5 rounded-lg border cursor-pointer ${
                  ing.scalable === false
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                    : 'border-white/10 bg-white/5 text-slate-400'
                }`}
              >
                {ing.scalable === false ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  markDirty();
                  setIngredients((p) => p.filter((_, i) => i !== idx));
                }}
                className="p-1.5 rounded-lg bg-white/5 text-slate-400 hover:text-rose-400 cursor-pointer"
                title="Remove row"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Cooking Steps Rows */}
      <div className="space-y-2 pt-3 border-t border-white/8">
        <div className="flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-[11px] text-slate-400">
            Cooking Instructions ({steps.length})
          </span>
          <button
            type="button"
            onClick={() => {
              markDirty();
              setSteps((p) => [...p, { text: '', timerMins: undefined }]);
            }}
            className="inline-flex items-center gap-1 text-emerald-400 font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Step
          </button>
        </div>
        <div className="space-y-1.5">
          {steps.map((s, idx) => (
            <div key={idx} className="flex items-start gap-1.5">
              <span className="pt-2 w-5 text-slate-500 font-mono-num font-bold shrink-0">
                {idx + 1}.
              </span>
              <textarea
                rows={2}
                value={s.text}
                onChange={(e) => updateStep(idx, { text: e.target.value })}
                placeholder={`Step ${idx + 1} instruction...`}
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-white"
              />
              <input
                type="number"
                min="0"
                max="240"
                value={s.timerMins ?? ''}
                onChange={(e) =>
                  updateStep(idx, { timerMins: e.target.value ? Number(e.target.value) : undefined })
                }
                placeholder="min"
                title="Step timer minutes"
                className="w-14 px-2 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-amber-300 font-mono-num"
              />
              <button
                type="button"
                onClick={() => {
                  markDirty();
                  setSteps((p) => p.filter((_, i) => i !== idx));
                }}
                className="p-1.5 rounded-lg bg-white/5 text-slate-400 hover:text-rose-400 cursor-pointer"
                title="Remove step"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Tweaks */}
      <label className="block space-y-1 pt-3 border-t border-white/8">
        <span className="text-[11px] font-semibold text-slate-400">My Kitchen Tweaks / Lessons</span>
        <textarea
          rows={2}
          value={myTweaks}
          onChange={(e) => { setMyTweaks(e.target.value); markDirty(); }}
          placeholder="e.g. Toasted whole pepper 1 min extra for smoky aroma"
          className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-slate-200"
        />
      </label>
    </form>
  );

  if (isMobilePage) {
    return (
      <div className="flex flex-col min-h-[70vh] rounded-2xl bg-orbit-card border border-white/8 overflow-hidden">
        <div className="px-3.5 py-3 border-b border-white/8 flex items-center justify-between gap-2 sticky top-0 bg-orbit-card z-10">
          <button
            type="button"
            onClick={handleClose}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </button>
          <span className="text-sm font-bold text-white truncate">Edit All</span>
          <span className="w-12" />
        </div>
        <div className="p-3.5 flex-1 overflow-y-auto">{body}</div>
        <div className="p-3 border-t border-white/8 bg-orbit-card flex gap-2 sticky bottom-0">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2.5 rounded-xl bg-white/5 text-xs font-semibold text-slate-300 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="recipe-edit-all-form"
            className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
          >
            Save Recipe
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
        <div className="px-5 py-3.5 border-b border-white/8 flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white truncate">Edit All · {recipe.name || 'New Recipe'}</h3>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close recipe editor"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center bg-white/5 text-slate-400 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{body}</div>
        <div className="px-5 py-3 border-t border-white/8 flex justify-end gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-xl bg-white/5 text-xs font-semibold text-slate-300 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="recipe-edit-all-form"
            className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
          >
            Save Recipe
          </button>
        </div>
      </div>
    </div>
  );
};
