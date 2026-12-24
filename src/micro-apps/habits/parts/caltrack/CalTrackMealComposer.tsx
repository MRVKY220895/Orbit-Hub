import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { compressImageFileToDataUrl } from '../../../../core/imageCompress';
import { loadOrbisAiConfig } from '../../../../core/orbis/geminiEngine';
import {
  DEFAULT_SAVED_FOODS,
  MEAL_SLOTS,
  computeAtwaterKcal,
  type ReusableFoodEntry,
} from '../../caltrackEngine';
import {
  analyzeMealPhotoWithGemini,
  analyzeMealTextWithGeminiOrOffline,
  calibrateMealWithGeminiOrOffline,
} from '../../caltrackAi';
import type { CalTrackFoodItem, MealSlotDiet } from '../../types';

export interface ComposedMealPayload {
  meal: MealSlotDiet;
  name: string;
  qty: number;
  unitLabel?: string;
  ingredientsText?: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  sodiumMg: number;
  photoDataUrl?: string;
  source: NonNullable<CalTrackFoodItem['source']>;
  aiCalibrated?: boolean;
  aiCalibrationNote?: string;
}

interface CalTrackMealComposerProps {
  defaultSlot: MealSlotDiet;
  /** Shows the top Snap/Quick-AI strip when logging a fresh AI meal */
  showAiBanner?: boolean;
  /** Prefill from Reuse library or Life Desk recipe */
  prefill?: ReusableFoodEntry;
  /** Existing logged food item when editing in place */
  editingItem?: CalTrackFoodItem;
  submitLabel?: string;
  onSubmit: (payload: ComposedMealPayload, saveToFavorites: boolean) => Promise<void>;
}

const QTY_CHIPS = [0.5, 1, 1.5, 2, 3];

/**
 * Dynamic 2-Stage Diet Meal Composer:
 * Fresh AI/Scan starts on Stage 1 ('input') and automatically slides to Stage 2 ('review')
 * once AI Analysis / Calibration / Offline Estimate returns — zero scrolling past the form!
 * Manual / Reuse / Edit opens directly on Stage 2 ('review') with inline editable fields.
 */
export const CalTrackMealComposer: React.FC<CalTrackMealComposerProps> = ({
  defaultSlot,
  showAiBanner = false,
  prefill,
  editingItem,
  submitLabel,
  onSubmit,
}) => {
  const src = editingItem || prefill;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const hasGemini = Boolean(loadOrbisAiConfig().geminiApiKey.trim());

  const [stage, setStage] = useState<'input' | 'review'>(() =>
    showAiBanner && !prefill && !editingItem ? 'input' : 'review'
  );
  const [dir, setDir] = useState<'next' | 'prev'>('next');

  const [photoUrl, setPhotoUrl] = useState<string>(src?.photoDataUrl || '');
  const [name, setName] = useState<string>(src?.name || '');
  const [meal, setMeal] = useState<MealSlotDiet>(src?.meal || defaultSlot);
  const [ingredientsText, setIngredientsText] = useState<string>(src?.ingredientsText || '');
  const [unitLabel, setUnitLabel] = useState<string>(src?.unitLabel || 'serving');
  const [qty, setQty] = useState<number>(
    editingItem ? editingItem.qty || 1 : prefill ? prefill.lastQty || 1 : 1
  );

  // Per 1× base macros (changing qty scales totals live without corrupting base!)
  const [kcal, setKcal] = useState<number>(src?.kcal ?? 0);
  const [proteinG, setProteinG] = useState<number>(src?.proteinG ?? 0);
  const [carbsG, setCarbsG] = useState<number>(src?.carbsG ?? 0);
  const [fatG, setFatG] = useState<number>(src?.fatG ?? 0);
  const [fiberG, setFiberG] = useState<number>(src?.fiberG ?? 0);
  const [sugarG, setSugarG] = useState<number>(src?.sugarG ?? 0);
  const [sodiumMg, setSodiumMg] = useState<number>(src?.sodiumMg ?? 0);

  const [source, setSource] = useState<NonNullable<CalTrackFoodItem['source']>>(
    editingItem?.source || (prefill?.origin === 'history' ? 'saved' : 'manual')
  );
  const [aiCalibrated, setAiCalibrated] = useState<boolean>(Boolean(editingItem?.aiCalibrated));
  const [aiNote, setAiNote] = useState<string>(editingItem?.aiCalibrationNote || '');
  const [breakdown, setBreakdown] = useState<Array<{ name: string; kcal: number; proteinG: number }>>([]);
  const [saveFav, setSaveFav] = useState<boolean>(false);

  const [busyMode, setBusyMode] = useState<null | 'analyze' | 'calibrate'>(null);
  const [err, setErr] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);

  const safeQty = Number.isFinite(qty) && qty > 0 ? Math.min(20, qty) : 1;
  const totalKcal = Math.round(kcal * safeQty);
  const totalP = Math.round(proteinG * safeQty);
  const totalC = Math.round(carbsG * safeQty);
  const totalF = Math.round(fatG * safeQty);
  const totalFib = Math.round(fiberG * safeQty);
  const atwaterBase = computeAtwaterKcal(proteinG, carbsG, fatG);
  const kcalDrift = Math.abs(atwaterBase - kcal);

  const goStage = (next: 'input' | 'review') => {
    setDir(next === 'review' ? 'next' : 'prev');
    setStage(next);
  };

  const applyDraft = (d: {
    title?: string;
    meal?: MealSlotDiet;
    ingredientsText?: string;
    unitLabel?: string;
    kcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
    sugarG: number;
    sodiumMg: number;
    note?: string;
    aiCalibrated?: boolean;
    breakdown?: Array<{ name: string; kcal: number; proteinG: number }>;
    source: NonNullable<CalTrackFoodItem['source']>;
  }) => {
    if (d.title) setName(d.title);
    if (d.meal && !editingItem) setMeal(d.meal);
    if (d.ingredientsText) setIngredientsText(d.ingredientsText);
    if (d.unitLabel) setUnitLabel(d.unitLabel);
    setKcal(d.kcal);
    setProteinG(d.proteinG);
    setCarbsG(d.carbsG);
    setFatG(d.fatG);
    setFiberG(d.fiberG);
    setSugarG(d.sugarG);
    setSodiumMg(d.sodiumMg);
    setSource(d.source);
    if (d.aiCalibrated) setAiCalibrated(true);
    setAiNote(d.note || '');
    setBreakdown(d.breakdown || []);
    setDir('next');
    setStage('review');
  };

  const handlePhoto = async (file?: File) => {
    if (!file) return;
    setErr('');
    const compressed = await compressImageFileToDataUrl(file, {
      maxDim: 840,
      quality: 0.78,
      preferWebP: true,
    });
    setPhotoUrl(compressed.dataUrl);
    if (hasGemini) {
      setBusyMode('analyze');
      try {
        const hint = [name.trim(), ingredientsText.trim()].filter(Boolean).join(' — ');
        const res = await analyzeMealPhotoWithGemini(compressed.dataUrl, hint);
        applyDraft(res);
      } catch (e) {
        setErr(e instanceof Error ? e.message : 'Photo scan failed.');
      } finally {
        setBusyMode(null);
      }
    }
  };

  const handleAnalyzeAi = async () => {
    const query = [name.trim(), ingredientsText.trim()].filter(Boolean).join(', ');
    if (!query && !photoUrl) {
      setErr('Enter a meal name/ingredients or attach a photo first.');
      return;
    }
    setErr('');
    setBusyMode('analyze');
    try {
      if (photoUrl && hasGemini) {
        const res = await analyzeMealPhotoWithGemini(photoUrl, query);
        applyDraft(res);
      } else {
        const res = await analyzeMealTextWithGeminiOrOffline(query || 'Mixed meal', meal);
        applyDraft(res);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'AI analysis failed.');
    } finally {
      setBusyMode(null);
    }
  };

  const handleCalibrate = async () => {
    if (!name.trim() && !ingredientsText.trim() && !photoUrl) {
      setErr('Add a recipe name or ingredients to re-check & calibrate.');
      return;
    }
    setErr('');
    setBusyMode('calibrate');
    try {
      const res = await calibrateMealWithGeminiOrOffline({
        title: name.trim(),
        ingredientsText: ingredientsText.trim(),
        meal,
        photoDataUrl: photoUrl || undefined,
        current: { kcal, proteinG, carbsG, fatG, fiberG, sugarG, sodiumMg },
      });
      applyDraft(res);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Calibration failed.');
    } finally {
      setBusyMode(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || kcal <= 0) {
      setErr('Provide a meal name and positive calories per 1 serving.');
      return;
    }
    setSaving(true);
    try {
      await onSubmit(
        {
          meal,
          name: name.trim(),
          qty: safeQty,
          unitLabel: unitLabel.trim() || undefined,
          ingredientsText: ingredientsText.trim() || undefined,
          kcal: Math.max(0, Math.round(kcal)),
          proteinG: Math.max(0, Math.round(proteinG)),
          carbsG: Math.max(0, Math.round(carbsG)),
          fatG: Math.max(0, Math.round(fatG)),
          fiberG: Math.max(0, Math.round(fiberG)),
          sugarG: Math.max(0, Math.round(sugarG)),
          sodiumMg: Math.max(0, Math.round(sodiumMg)),
          photoDataUrl: photoUrl || undefined,
          source,
          aiCalibrated,
          aiCalibrationNote: aiNote.trim() || undefined,
        },
        saveFav
      );
    } finally {
      setSaving(false);
    }
  };

  const bumpQty = (delta: number) => {
    setQty((prev) => {
      const next = Math.round(((prev || 1) + delta) * 4) / 4;
      return Math.min(20, Math.max(0.25, next));
    });
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => void handlePhoto(e.target.files?.[0])}
      />

      {stage === 'input' ? (
        <div
          key="meal_stage_input"
          className={`${dir === 'prev' ? 'orbit-stage-prev' : 'orbit-view-enter'} space-y-3.5`}
        >
          {/* Quick Presets Strip */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {DEFAULT_SAVED_FOODS.slice(0, 5).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() =>
                  applyDraft({
                    title: f.name,
                    meal: f.meal,
                    kcal: f.kcal,
                    proteinG: f.proteinG,
                    carbsG: f.carbsG,
                    fatG: f.fatG,
                    fiberG: f.fiberG,
                    sugarG: f.sugarG || 2,
                    sodiumMg: f.sodiumMg || 200,
                    note: 'Loaded preset — scale quantity or tap Re-check to calibrate.',
                    source: 'saved',
                  })
                }
                className="orbit-tap shrink-0 px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-[11px] font-medium text-slate-300 hover:border-emerald-500/40 cursor-pointer"
              >
                {f.name.split(' ').slice(0, 2).join(' ')}
              </button>
            ))}
          </div>

          {photoUrl && (
            <div className="relative rounded-2xl overflow-hidden border border-white/10 h-32 bg-orbit-bg">
              <img
                src={photoUrl}
                alt={name || 'Meal preview'}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-2 right-2 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="px-2 py-1 rounded-full bg-black/70 text-white text-[10px] font-semibold cursor-pointer"
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoUrl('')}
                  aria-label="Remove meal photo"
                  className="p-1 rounded-full bg-black/70 text-white hover:bg-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Recipe Name, Slot & Ingredients */}
          <div className="rounded-2xl bg-orbit-bg border border-white/10 p-3.5 space-y-2.5">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Meal / Recipe name (e.g., Idli with Sambar)"
                aria-label="Meal or recipe name"
                className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-orbit-card border border-white/10 text-xs font-semibold text-white placeholder:text-slate-500"
              />
              <select
                value={meal}
                onChange={(e) => setMeal(e.target.value as MealSlotDiet)}
                aria-label="Meal slot"
                className="px-2.5 py-2.5 rounded-xl bg-orbit-card border border-white/10 text-xs font-semibold text-white shrink-0"
              >
                {MEAL_SLOTS.map((s) => (
                  <option key={s} value={s} className="bg-orbit-card">
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <textarea
              rows={3}
              value={ingredientsText}
              onChange={(e) => setIngredientsText(e.target.value)}
              placeholder="Ingredients & prep notes (e.g., 3 idli, 1 bowl sambar, 1 tbsp coconut chutney, 1 tsp oil)"
              aria-label="Ingredients and prep notes"
              className="w-full px-3 py-2.5 rounded-xl bg-orbit-card border border-white/10 text-xs text-white placeholder:text-slate-500 resize-none"
            />

            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <button
                type="button"
                disabled={busyMode !== null}
                onClick={() => inputRef.current?.click()}
                className="orbit-tap inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-orbit-card border border-white/10 text-slate-200 hover:border-emerald-500/40 text-xs font-semibold cursor-pointer disabled:opacity-45"
              >
                <Camera className="w-3.5 h-3.5 text-emerald-400" />
                <span>{photoUrl ? 'Retake' : 'Photo'}</span>
              </button>

              <button
                type="button"
                disabled={busyMode !== null}
                onClick={() => void handleAnalyzeAi()}
                className="orbit-tap flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-45"
              >
                {busyMode === 'analyze' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{hasGemini ? 'Analyze with AI' : 'Estimate Offline'}</span>
              </button>

              <button
                type="button"
                disabled={busyMode !== null}
                onClick={() => void handleCalibrate()}
                className="orbit-tap w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-500/18 border border-indigo-500/40 text-indigo-300 text-xs font-bold cursor-pointer disabled:opacity-45"
                title="Re-check and calibrate macros using recipe name & ingredients"
              >
                {busyMode === 'calibrate' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>Re-check &amp; Calibrate</span>
              </button>
            </div>

            {!hasGemini && (
              <p className="text-[10.5px] text-amber-300/90 leading-relaxed">
                Offline mode active — results open in a clean review page. Switch AI Brain to Gemini in App Settings → ORBIS AI for Vision scans.
              </p>
            )}
          </div>

          {err && (
            <div className="rounded-xl bg-rose-500/12 border border-rose-500/35 px-3 py-2 text-xs text-rose-300">
              {err}
            </div>
          )}

          <button
            type="button"
            onClick={() => goStage('review')}
            className="w-full py-1.5 text-xs font-semibold text-slate-400 hover:text-white inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <span>Enter macros manually</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div key="meal_stage_review" className="orbit-stage-next space-y-3.5">
          {/* Compact header bar when coming from AI/Scan */}
          {showAiBanner && !prefill && !editingItem && (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => goStage('input')}
                className="orbit-tap inline-flex items-center gap-1 text-xs font-semibold text-cyan-400 hover:underline cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Edit photo / ingredients</span>
              </button>
              <button
                type="button"
                disabled={busyMode !== null}
                onClick={() => void handleCalibrate()}
                className="orbit-tap inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/15 border border-indigo-500/35 text-indigo-300 text-[11px] font-bold cursor-pointer disabled:opacity-45"
              >
                {busyMode === 'calibrate' ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RefreshCw className="w-3 h-3" />
                )}
                <span>Re-check</span>
              </button>
            </div>
          )}

          {/* Reused Badge */}
          {prefill && (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 flex items-center justify-between gap-2 text-[11px] text-emerald-300">
              <span>
                Reusing <strong>{prefill.name}</strong>
                {prefill.timesLogged > 0 ? ` · logged ${prefill.timesLogged}× before` : ''}
              </span>
              <span className="font-mono-num text-[10px] opacity-80">Amend qty to scale</span>
            </div>
          )}

          {/* AI Calibration Note & Breakdown */}
          {(aiNote || breakdown.length > 0) && (
            <div className="rounded-2xl bg-indigo-500/10 border border-indigo-500/30 p-3 space-y-2">
              {aiNote && (
                <div className="text-[11px] text-indigo-200 flex items-start gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{aiNote}</span>
                </div>
              )}
              {breakdown.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {breakdown.map((b, i) => (
                    <span
                      key={`${b.name}_${i}`}
                      className="px-2 py-0.5 rounded-full bg-orbit-card border border-white/10 font-mono-num text-[10px] text-slate-300"
                    >
                      {b.name}: {b.kcal} kcal · {b.proteinG}g P
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Live Quantity Scaler */}
          <div className="rounded-2xl bg-orbit-bg border border-emerald-500/30 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-emerald-400">
                  {name || 'Meal Summary'}
                </div>
                <div className="font-mono-num text-base font-extrabold text-white mt-0.5">
                  {totalKcal} kcal
                  <span className="text-[11px] font-semibold text-slate-400 ml-2">
                    {totalP}P · {totalC}C · {totalF}F · {totalFib}g Fib
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => bumpQty(-0.5)}
                  aria-label="Decrease quantity"
                  className="orbit-tap w-8 h-8 rounded-lg bg-orbit-card border border-white/10 text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.25"
                  min="0.25"
                  max="20"
                  value={qty}
                  onChange={(e) => setQty(parseFloat(e.target.value) || 1)}
                  aria-label="Meal quantity"
                  className="w-16 px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-center font-mono-num font-bold text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => bumpQty(0.5)}
                  aria-label="Increase quantity"
                  className="orbit-tap w-8 h-8 rounded-lg bg-orbit-card border border-white/10 text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {QTY_CHIPS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setQty(v)}
                    className={`orbit-tap px-2.5 py-1 rounded-lg font-mono-num text-[11px] font-bold border cursor-pointer ${
                      safeQty === v
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-orbit-card border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {v}×
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={unitLabel}
                onChange={(e) => setUnitLabel(e.target.value)}
                placeholder="unit (bowl, idli)"
                aria-label="Serving unit label"
                className="w-28 px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-slate-300"
              />
            </div>
          </div>

          {/* Inline Name / Slot / Ingredients when editing directly or on Manual/Reuse */}
          {(!showAiBanner || prefill || editingItem) && (
            <div className="rounded-2xl bg-orbit-bg border border-white/10 p-3 space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Meal / Recipe name"
                  aria-label="Meal or recipe name"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-semibold text-white placeholder:text-slate-500"
                />
                <select
                  value={meal}
                  onChange={(e) => setMeal(e.target.value as MealSlotDiet)}
                  aria-label="Meal slot"
                  className="px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-semibold text-white shrink-0"
                >
                  {MEAL_SLOTS.map((s) => (
                    <option key={s} value={s} className="bg-orbit-card">
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                rows={2}
                value={ingredientsText}
                onChange={(e) => setIngredientsText(e.target.value)}
                placeholder="Ingredients & prep notes"
                aria-label="Ingredients and prep notes"
                className="w-full px-3 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs text-white placeholder:text-slate-500 resize-none"
              />
              <button
                type="button"
                disabled={busyMode !== null}
                onClick={() => void handleCalibrate()}
                className="orbit-tap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500/18 border border-indigo-500/40 text-indigo-300 text-[11px] font-bold cursor-pointer disabled:opacity-45"
              >
                {busyMode === 'calibrate' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>Re-check &amp; Calibrate</span>
              </button>
            </div>
          )}

          {/* Editable Base Macros (Per 1×) */}
          <div className="rounded-2xl bg-orbit-bg border border-white/10 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-300">
                Base nutrition (per 1 {unitLabel || 'serving'})
              </span>
              {kcalDrift > 35 && atwaterBase > 0 && (
                <button
                  type="button"
                  onClick={() => setKcal(atwaterBase)}
                  className="text-[11px] font-mono-num font-bold text-amber-300 hover:underline cursor-pointer"
                >
                  4P+4C+9F ≈ {atwaterBase} · Match
                </button>
              )}
            </div>

            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  ['kcal', kcal, setKcal, 'Calories per serving'],
                  ['Protein g', proteinG, setProteinG, 'Protein grams per serving'],
                  ['Carbs g', carbsG, setCarbsG, 'Carbs grams per serving'],
                  ['Fat g', fatG, setFatG, 'Fat grams per serving'],
                ] as const
              ).map(([lbl, val, setter, aria]) => (
                <label key={lbl} className="space-y-1">
                  <span className="text-[11px] text-slate-400 block">{lbl}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={val || ''}
                    onChange={(e) => setter(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    aria-label={aria}
                    placeholder="0"
                    className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 font-mono-num font-bold text-xs text-white"
                  />
                </label>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['Fiber g', fiberG, setFiberG],
                  ['Sugar g', sugarG, setSugarG],
                  ['Sodium mg', sodiumMg, setSodiumMg],
                ] as const
              ).map(([lbl, val, setter]) => (
                <label key={lbl} className="space-y-1">
                  <span className="text-[11px] text-slate-400 block">{lbl}</span>
                  <input
                    type="number"
                    min="0"
                    value={val || ''}
                    onChange={(e) => setter(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    placeholder="0"
                    className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 font-mono-num text-xs text-slate-200"
                  />
                </label>
              ))}
            </div>
          </div>

          {err && (
            <div className="rounded-xl bg-rose-500/12 border border-rose-500/35 px-3 py-2 text-xs text-rose-300">
              {err}
            </div>
          )}

          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={saveFav}
              onChange={(e) => setSaveFav(e.target.checked)}
              className="accent-emerald-500"
            />
            Save / update calibrated recipe in Favorites for 1-tap reuse
          </label>

          <button
            type="submit"
            disabled={saving || busyMode !== null}
            className="orbit-tap w-full min-h-[42px] py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer disabled:opacity-50"
          >
            {submitLabel ||
              (editingItem ? 'Save Changes' : `Add ${safeQty !== 1 ? `${safeQty}× ` : ''}to Daily Log`)}
          </button>
        </div>
      )}
    </form>
  );
};
