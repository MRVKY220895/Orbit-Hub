import React, { useRef, useState } from 'react';
import {
  Camera,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { compressImageFileToDataUrl } from '../../../../core/imageCompress';
import { loadOrbisAiConfig } from '../../../../core/orbis/geminiEngine';
import { playReminderTone } from '../../../../core/reminderNotifier';
import {
  CALTRACK_GOAL_MODES,
  DEFAULT_SAVED_FOODS,
  MEAL_SLOTS,
} from '../../caltrackEngine';
import {
  analyzeMealPhotoWithGemini,
  analyzeMealTextWithGeminiOrOffline,
  askGeminiNutritionCoach,
  type AnalyzedMealDraft,
} from '../../caltrackAi';
import type { CalTrackIntervalReminder, MealSlotDiet } from '../../types';
import type { CalTrackController } from './useCalTrack';

export const CalTrackSheets: React.FC<{ ct: CalTrackController }> = ({ ct }) => {
  const {
    activeWeight,
    calSheet,
    dayTotals,
    goalSpec,
    logFoodItem,
    plannerRecipes,
    savedFoods,
    setCalSheet,
    setGoalMode,
    settings,
    updateBmiProfile,
    updateReminders,
    updateSettings,
  } = ct;

  if (!calSheet) return null;

  const title = (() => {
    switch (calSheet.kind) {
      case 'scan':
        return 'AI Meal Scan & Smart Log';
      case 'add_food':
        return `Log Food (${calSheet.defaultSlot || 'Meal'})`;
      case 'goals':
        return 'Physique Goal Mode';
      case 'micros':
        return 'Micronutrients & Electrolytes';
      case 'bmi':
        return 'BMI Calculator & Weight Target';
      case 'reminders':
        return 'Interval Reminders';
      case 'summary':
        return 'Daily Nutrition Report';
    }
  })();

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 orbit-backdrop-in"
      onClick={() => setCalSheet(null)}
    >
      <div
        role="dialog"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[86vh] rounded-t-3xl sm:rounded-2xl bg-orbit-card border-t sm:border border-white/12 shadow-2xl flex flex-col overflow-hidden orbit-sheet-in"
      >
        <div className="px-5 py-3.5 border-b border-white/8 flex items-center justify-between gap-2 shrink-0">
          <h3 className="text-sm font-bold text-white truncate">{title}</h3>
          <button
            type="button"
            onClick={() => setCalSheet(null)}
            aria-label="Close diet modal"
            className="orbit-tap w-8 h-8 rounded-full bg-orbit-bg border border-white/10 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex-1 text-xs space-y-4">
          {calSheet.kind === 'scan' && (
            <ScanMealBody
              onLogged={async (draft, photoDataUrl, mult) => {
                await logFoodItem({
                  meal: draft.meal,
                  name: draft.title,
                  qty: mult,
                  kcal: draft.kcal,
                  proteinG: draft.proteinG,
                  carbsG: draft.carbsG,
                  fatG: draft.fatG,
                  fiberG: draft.fiberG,
                  sugarG: draft.sugarG,
                  sodiumMg: draft.sodiumMg,
                  photoDataUrl,
                  source: draft.source,
                });
                setCalSheet(null);
              }}
            />
          )}

          {calSheet.kind === 'add_food' && (
            <AddFoodBody
              defaultSlot={calSheet.defaultSlot || 'Lunch'}
              savedFoods={savedFoods}
              plannerRecipes={plannerRecipes}
              onAdd={async (item, fav) => {
                await logFoodItem(item, fav);
                setCalSheet(null);
              }}
            />
          )}

          {calSheet.kind === 'goals' && (
            <div className="space-y-2">
              {CALTRACK_GOAL_MODES.map((g) => {
                const active = settings.goalModeId === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => void setGoalMode(g.id)}
                    className={`orbit-tap w-full p-3.5 rounded-2xl text-left space-y-1 border cursor-pointer transition-colors ${
                      active
                        ? 'bg-emerald-500/12 border-emerald-500/45'
                        : 'bg-orbit-bg border-white/8 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-white">{g.label}</span>
                      <span className="font-mono-num font-bold text-emerald-400">
                        {g.deltaKcal > 0 ? '+' : ''}
                        {g.deltaKcal} kcal/d
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">{g.desc}</div>
                    <div className="font-mono-num text-[11px] text-slate-500 pt-0.5">
                      {g.proteinG}P · {g.carbsG}C · {g.fatG}F · {g.fiberG}g Fiber
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {calSheet.kind === 'micros' && (
            <div className="divide-y divide-white/8 rounded-2xl bg-orbit-bg px-4 border border-white/8">
              {[
                ['Dietary Fiber', dayTotals.fiberG, goalSpec.fiberTargetG, 'g', '#10B981'],
                ['Total Sugar (Limit)', dayTotals.sugarG, goalSpec.mode.sugarLimitG, 'g', '#F59E0B'],
                ['Sodium (Limit)', dayTotals.sodiumMg, goalSpec.mode.sodiumLimitMg, 'mg', '#38BDF8'],
              ].map(([lbl, cur, max, unit, col]) => {
                const pct = Math.min(100, Math.round((Number(cur) / Math.max(1, Number(max))) * 100));
                return (
                  <div key={String(lbl)} className="py-3.5 space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-white">{lbl}</span>
                      <span className="font-mono-num text-slate-300">
                        {cur} / {max} {unit}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-500/20 overflow-hidden">
                      <div
                        className="h-full rounded-full orbit-bar-fill"
                        style={{ width: `${pct}%`, backgroundColor: String(col) }}
                      />
                    </div>
                  </div>
                );
              })}
              <p className="py-3 text-[11px] text-slate-400">
                Tip: Gemini Photo Scan &amp; Smart Text Log estimate fiber, sugar, and sodium automatically for every meal.
              </p>
            </div>
          )}

          {calSheet.kind === 'bmi' && (
            <BmiBody
              activeWeight={activeWeight}
              heightCm={goalSpec.bmr ? Math.round(((goalSpec.bmr - 5 + 140 - 10 * activeWeight) / 6.25)) : 174}
              goalSpec={goalSpec}
              onSave={(patch) => void updateBmiProfile(patch)}
            />
          )}

          {calSheet.kind === 'reminders' && (
            <RemindersBody
              reminders={settings.reminders || []}
              syncWater={Boolean(settings.syncWaterToHabits)}
              waterTargetCups={settings.waterTargetCups}
              onChangeReminders={(next) => void updateReminders(next)}
              onChangeWaterTarget={(cups) => void updateSettings({ waterTargetCups: cups })}
              onToggleSyncWater={(v) => void updateSettings({ syncWaterToHabits: v })}
            />
          )}

          {calSheet.kind === 'summary' && (
            <SummaryBody ct={ct} />
          )}
        </div>
      </div>
    </div>
  );
};

const ScanMealBody: React.FC<{
  onLogged: (draft: AnalyzedMealDraft, photoDataUrl: string | undefined, mult: number) => Promise<void>;
}> = ({ onLogged }) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [textInput, setTextInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [mult, setMult] = useState(1);
  const [draft, setDraft] = useState<AnalyzedMealDraft | null>(null);
  const hasGemini = Boolean(loadOrbisAiConfig().geminiApiKey.trim());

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
      setBusy(true);
      try {
        const res = await analyzeMealPhotoWithGemini(compressed.dataUrl, textInput);
        setDraft(res);
      } catch (e) {
        setErr(e instanceof Error ? e.message : 'Photo scan failed.');
      } finally {
        setBusy(false);
      }
    }
  };

  const handleAnalyzeText = async () => {
    if (!textInput.trim()) return;
    setErr('');
    setBusy(true);
    try {
      const res = await analyzeMealTextWithGeminiOrOffline(textInput);
      setDraft(res);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Meal analysis failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3.5">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => void handlePhoto(e.target.files?.[0])}
      />

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="orbit-tap inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer shrink-0 disabled:opacity-50"
        >
          <Camera className="w-4 h-4" />
          <span>Snap Photo</span>
        </button>
        <input
          type="text"
          value={textInput}
          onChange={(e) => setTextInput(e.target.value)}
          placeholder="Or type: 3 idli, sambar, 2 boiled eggs..."
          aria-label="Describe your meal"
          className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white placeholder:text-slate-500"
        />
        <button
          type="button"
          disabled={busy || !textInput.trim()}
          onClick={() => void handleAnalyzeText()}
          className="orbit-tap inline-flex items-center justify-center p-2.5 rounded-xl bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 cursor-pointer shrink-0 disabled:opacity-45"
          title={hasGemini ? 'Analyze with Gemini AI' : 'Estimate Offline'}
          aria-label="Analyze meal"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
        </button>
      </div>

      {/* Quick Presets */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {DEFAULT_SAVED_FOODS.slice(0, 5).map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() =>
              setDraft({
                title: f.name,
                meal: f.meal,
                kcal: f.kcal,
                proteinG: f.proteinG,
                carbsG: f.carbsG,
                fatG: f.fatG,
                fiberG: f.fiberG,
                sugarG: f.sugarG || 2,
                sodiumMg: f.sodiumMg || 200,
                source: 'manual',
              })
            }
            className="orbit-tap shrink-0 px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/8 text-[11px] font-medium text-slate-300 hover:border-emerald-500/40 cursor-pointer"
          >
            {f.name.split(' ').slice(0, 2).join(' ')}
          </button>
        ))}
      </div>

      {!hasGemini && (
        <p className="text-[10.5px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2">
          Offline estimator active. Connect a Gemini API key in <strong>App Settings → ORBIS AI</strong> for Photo Vision &amp; precise macros.
        </p>
      )}

      {photoUrl && (
        <div className="relative rounded-2xl overflow-hidden border border-white/10 h-36 bg-orbit-bg">
          <img src={photoUrl} alt="Meal preview" className="w-full h-full object-cover" />
          <button
            type="button"
            onClick={() => setPhotoUrl('')}
            aria-label="Remove meal photo"
            className="absolute top-2 right-2 p-1 rounded-full bg-black/70 text-white hover:bg-rose-500 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {err && (
        <div className="rounded-xl bg-rose-500/12 border border-rose-500/35 px-3 py-2 text-[11px] text-rose-300">
          {err}
        </div>
      )}

      {draft && (
        <div className="rounded-2xl bg-orbit-bg border border-emerald-500/30 p-3.5 space-y-3 orbit-enter-card">
          <div className="flex items-baseline justify-between gap-2">
            <input
              type="text"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              className="flex-1 min-w-0 bg-transparent font-bold text-sm text-white focus:outline-none"
            />
            <span className="font-mono-num font-extrabold text-base text-emerald-400 shrink-0">
              {Math.round(draft.kcal * mult)} kcal
            </span>
          </div>

          <div className="grid grid-cols-4 divide-x divide-white/10 text-center font-mono-num text-xs">
            <div><div className="text-[10px] text-slate-400">Protein</div><div className="font-bold text-emerald-300">{Math.round(draft.proteinG * mult)}g</div></div>
            <div><div className="text-[10px] text-slate-400">Carbs</div><div className="font-bold text-sky-300">{Math.round(draft.carbsG * mult)}g</div></div>
            <div><div className="text-[10px] text-slate-400">Fat</div><div className="font-bold text-amber-300">{Math.round(draft.fatG * mult)}g</div></div>
            <div><div className="text-[10px] text-slate-400">Fiber</div><div className="font-bold text-indigo-300">{Math.round(draft.fiberG * mult)}g</div></div>
          </div>

          {draft.note && <p className="text-[10.5px] text-slate-400">{draft.note}</p>}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/8">
            <select
              value={draft.meal}
              onChange={(e) => setDraft({ ...draft, meal: e.target.value as MealSlotDiet })}
              className="px-2.5 py-1.5 rounded-xl bg-orbit-card border border-white/10 text-xs font-semibold text-white"
            >
              {MEAL_SLOTS.map((s) => (
                <option key={s} value={s} className="bg-orbit-card">{s}</option>
              ))}
            </select>

            <div className="flex items-center gap-1 p-0.5 rounded-xl bg-orbit-card border border-white/8">
              {[0.5, 1, 1.5, 2].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setMult(v)}
                  className={`orbit-tap px-2.5 py-1 rounded-lg font-mono-num text-[11px] font-bold cursor-pointer ${
                    mult === v ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  {v}×
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void onLogged(draft, photoUrl || undefined, mult)}
            className="orbit-tap w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
          >
            Add to Daily Log
          </button>
        </div>
      )}
    </div>
  );
};

const AddFoodBody: React.FC<{
  defaultSlot: MealSlotDiet;
  savedFoods: Array<{ id: string; name: string; meal: MealSlotDiet; kcal: number; proteinG: number; carbsG: number; fatG: number; fiberG: number; sugarG?: number; sodiumMg?: number }>;
  plannerRecipes: Array<{ id: string; name: string; meal: MealSlotDiet; estKcal: number; estProtein: number }>;
  onAdd: (
    item: { meal: MealSlotDiet; name: string; qty: number; kcal: number; proteinG: number; carbsG: number; fatG: number; fiberG: number; sugarG?: number; sodiumMg?: number; source: 'manual' | 'saved' | 'meal_planner' },
    saveFav: boolean
  ) => Promise<void>;
}> = ({ defaultSlot, savedFoods, plannerRecipes, onAdd }) => {
  const [name, setName] = useState('');
  const [meal, setMeal] = useState<MealSlotDiet>(defaultSlot);
  const [kcal, setKcal] = useState('');
  const [p, setP] = useState('');
  const [c, setC] = useState('');
  const [f, setF] = useState('');
  const [fib, setFib] = useState('');
  const [saveFav, setSaveFav] = useState(false);

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const k = parseInt(kcal, 10) || 0;
          if (!name.trim() || k <= 0) return;
          void onAdd(
            {
              meal,
              name: name.trim(),
              qty: 1,
              kcal: k,
              proteinG: parseInt(p, 10) || 0,
              carbsG: parseInt(c, 10) || 0,
              fatG: parseInt(f, 10) || 0,
              fiberG: parseInt(fib, 10) || 0,
              sugarG: 2,
              sodiumMg: 200,
              source: 'manual',
            },
            saveFav
          );
        }}
        className="rounded-2xl bg-orbit-bg border border-white/8 p-3.5 space-y-2.5"
      >
        <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
          Custom Food Entry
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            required
            placeholder="Food name (e.g., Paneer Bowl)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Custom food name"
            className="col-span-2 px-3 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs text-white"
          />
          <select
            value={meal}
            onChange={(e) => setMeal(e.target.value as MealSlotDiet)}
            className="px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-semibold text-white"
          >
            {MEAL_SLOTS.map((s) => (
              <option key={s} value={s} className="bg-orbit-card">{s}</option>
            ))}
          </select>
          <input
            type="number"
            required
            min="1"
            placeholder="Calories (kcal)"
            value={kcal}
            onChange={(e) => setKcal(e.target.value)}
            aria-label="Custom food calories"
            className="px-3 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
          />
          <input
            type="number"
            placeholder="Protein (g)"
            value={p}
            onChange={(e) => setP(e.target.value)}
            aria-label="Custom food protein"
            className="px-3 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
          />
          <input
            type="number"
            placeholder="Carbs (g)"
            value={c}
            onChange={(e) => setC(e.target.value)}
            className="px-3 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
          />
          <input
            type="number"
            placeholder="Fat (g)"
            value={f}
            onChange={(e) => setF(e.target.value)}
            className="px-3 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
          />
          <input
            type="number"
            placeholder="Fiber (g)"
            value={fib}
            onChange={(e) => setFib(e.target.value)}
            className="px-3 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
          />
        </div>
        <label className="flex items-center gap-2 text-[11px] text-slate-400 cursor-pointer">
          <input
            type="checkbox"
            checked={saveFav}
            onChange={(e) => setSaveFav(e.target.checked)}
            className="accent-emerald-500"
          />
          Save to Quick Re-Log favorites
        </label>
        <button
          type="submit"
          className="orbit-tap w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
        >
          Save Food
        </button>
      </form>

      {plannerRecipes.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-indigo-300 px-1">
            From Life Desk · Meal Planner
          </div>
          <div className="divide-y divide-white/8 rounded-2xl bg-orbit-bg border border-indigo-500/25 px-3">
            {plannerRecipes.slice(0, 6).map((r) => (
              <div key={r.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">{r.name}</div>
                  <div className="text-[10.5px] font-mono-num text-slate-400">
                    ~{r.estKcal} kcal · ~{r.estProtein}g P · {r.meal}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void onAdd(
                      {
                        meal,
                        name: r.name,
                        qty: 1,
                        kcal: r.estKcal,
                        proteinG: r.estProtein,
                        carbsG: Math.round((r.estKcal * 0.45) / 4),
                        fatG: Math.round((r.estKcal * 0.28) / 9),
                        fiberG: 5,
                        source: 'meal_planner',
                      },
                      false
                    )
                  }
                  aria-label={`Add ${r.name}`}
                  className="orbit-tap w-8 h-8 rounded-full bg-indigo-500/18 text-indigo-300 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="divide-y divide-white/8 rounded-2xl bg-orbit-bg border border-white/8 px-3">
        {savedFoods.map((sf) => (
          <div key={sf.id} className="py-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-semibold text-white truncate">{sf.name}</div>
              <div className="text-[10.5px] font-mono-num text-slate-400">
                {sf.kcal} kcal · {sf.proteinG}P · {sf.fiberG}g Fib
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                void onAdd(
                  {
                    meal,
                    name: sf.name,
                    qty: 1,
                    kcal: sf.kcal,
                    proteinG: sf.proteinG,
                    carbsG: sf.carbsG,
                    fatG: sf.fatG,
                    fiberG: sf.fiberG,
                    sugarG: sf.sugarG,
                    sodiumMg: sf.sodiumMg,
                    source: 'saved',
                  },
                  false
                )
              }
              aria-label={`Quick add ${sf.name}`}
              className="orbit-tap w-8 h-8 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

const BmiBody: React.FC<{
  activeWeight: number;
  heightCm: number;
  goalSpec: CalTrackController['goalSpec'];
  onSave: (patch: { heightCm?: number; goalWeightKg?: number; weightKg?: number }) => void;
}> = ({ activeWeight, heightCm, goalSpec, onSave }) => {
  const [h, setH] = useState(String(Math.max(120, Math.min(230, heightCm || 174))));
  const [w, setW] = useState(String(activeWeight));
  const [g, setG] = useState('');

  const hNum = parseFloat(h) || 174;
  const wNum = parseFloat(w) || activeWeight;
  const gNum = parseFloat(g) || wNum;
  const bmi = Number((wNum / ((hNum / 100) * (hNum / 100))).toFixed(1));
  const cat = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Healthy Weight' : bmi < 30 ? 'Overweight' : 'Obese';
  const pinLeft = Math.min(94, Math.max(6, Math.round(((bmi - 15) / (34 - 15)) * 100)));
  const diffKg = Math.abs(wNum - gNum);
  const wks =
    goalSpec.mode.deltaKcal === 0 || diffKg < 0.2
      ? 0
      : Math.ceil((diffKg * 7700) / (Math.abs(goalSpec.mode.deltaKcal) * 7));

  return (
    <div className="space-y-3.5">
      <div className="rounded-2xl bg-orbit-bg border border-white/8 p-4 space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <div className="text-[10.5px] text-slate-400">Calculated BMI</div>
            <div className="text-2xl font-bold font-mono-num text-emerald-400">
              {bmi} <span className="text-xs font-medium text-white">{cat}</span>
            </div>
          </div>
          <div className="text-right font-mono-num text-[11px] text-slate-400">
            BMR {goalSpec.bmr} · TDEE {goalSpec.tdee}
          </div>
        </div>
        <div className="relative pt-2 pb-1">
          <div className="grid grid-cols-4 h-2 rounded-full overflow-hidden gap-0.5">
            <div className="bg-sky-400" />
            <div className="bg-emerald-400" />
            <div className="bg-amber-400" />
            <div className="bg-rose-400" />
          </div>
          <div
            className="absolute top-1 w-3 h-4 rounded-full bg-white border-2 border-orbit-bg shadow transition-all duration-300"
            style={{ left: `calc(${pinLeft}% - 6px)` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className="text-[10px] text-slate-400 block mb-1">Height (cm)</label>
          <input type="number" value={h} onChange={(e) => setH(e.target.value)} className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 font-mono-num text-xs text-white" />
        </div>
        <div>
          <label className="text-[10px] text-slate-400 block mb-1">Current (kg)</label>
          <input type="number" step="0.1" value={w} onChange={(e) => setW(e.target.value)} className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 font-mono-num text-xs text-white" />
        </div>
        <div>
          <label className="text-[10px] text-slate-400 block mb-1">Goal (kg)</label>
          <input type="number" step="0.1" placeholder="70" value={g} onChange={(e) => setG(e.target.value)} className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 font-mono-num text-xs text-white" />
        </div>
      </div>

      {wks > 0 && (
        <div className="p-3 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-300 text-xs">
          {diffKg.toFixed(1)} kg to goal · Estimated <strong>~{wks} weeks</strong> at {goalSpec.mode.label}
        </div>
      )}

      <button
        type="button"
        onClick={() =>
          onSave({
            heightCm: parseFloat(h) || undefined,
            weightKg: parseFloat(w) || undefined,
            goalWeightKg: g ? parseFloat(g) : undefined,
          })
        }
        className="orbit-tap w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
      >
        Save BMI Stats
      </button>
    </div>
  );
};

const RemindersBody: React.FC<{
  reminders: CalTrackIntervalReminder[];
  syncWater: boolean;
  waterTargetCups: number;
  onChangeReminders: (next: CalTrackIntervalReminder[]) => void;
  onChangeWaterTarget: (cups: number) => void;
  onToggleSyncWater: (v: boolean) => void;
}> = ({ reminders, syncWater, waterTargetCups, onChangeReminders, onChangeWaterTarget, onToggleSyncWater }) => {
  const update = (idx: number, patch: Partial<CalTrackIntervalReminder>) => {
    onChangeReminders(reminders.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  return (
    <div className="space-y-3.5">
      <div className="rounded-2xl bg-orbit-bg border border-white/8 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-white">Daily Hydration Target</span>
          <span className="font-mono-num text-cyan-400 font-bold">
            {(waterTargetCups * 0.25).toFixed(2)} L ({waterTargetCups} cups)
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {[8, 10, 12, 14].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onChangeWaterTarget(c)}
              className={`orbit-tap py-1.5 rounded-xl border text-[11px] font-mono-num font-bold cursor-pointer ${
                waterTargetCups === c
                  ? 'bg-cyan-500/20 border-cyan-500/45 text-cyan-300'
                  : 'bg-orbit-card border-white/8 text-slate-400'
              }`}
            >
              {(c * 0.25).toFixed(1)}L
            </button>
          ))}
        </div>
        <label className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-300 cursor-pointer">
          <span>Auto-check Water Habit when target is hit</span>
          <input
            type="checkbox"
            checked={syncWater}
            onChange={(e) => onToggleSyncWater(e.target.checked)}
            className="accent-emerald-500"
          />
        </label>
      </div>

      <div className="divide-y divide-white/8 rounded-2xl bg-orbit-bg border border-white/8 px-4">
        {reminders.map((r, i) => (
          <div key={r.id} className="py-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-white">{r.title}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => playReminderTone(r.tone)}
                  title="Preview alert tone"
                  aria-label={`Preview ${r.tone} tone`}
                  className="orbit-tap w-7 h-7 rounded-full bg-orbit-card border border-white/10 text-cyan-400 flex items-center justify-center cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={r.enabled}
                  aria-label={`Toggle ${r.title}`}
                  onClick={() => update(i, { enabled: !r.enabled, lastTriggeredAt: new Date().toISOString() })}
                  className={`w-10 h-6 rounded-full p-0.5 transition-colors duration-200 cursor-pointer ${
                    r.enabled ? 'bg-emerald-500' : 'bg-slate-500/45'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow orbit-toggle-thumb ${
                      r.enabled ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              {r.mode === 'interval' ? (
                <select
                  value={r.everyMin}
                  onChange={(e) => update(i, { everyMin: parseInt(e.target.value, 10) })}
                  className="px-2.5 py-1 rounded-lg bg-orbit-card border border-white/10 font-mono-num text-white"
                >
                  <option value={60} className="bg-orbit-card">Every 1 hr</option>
                  <option value={90} className="bg-orbit-card">Every 1.5 hr</option>
                  <option value={120} className="bg-orbit-card">Every 2 hr</option>
                  <option value={240} className="bg-orbit-card">Every 4 hr</option>
                </select>
              ) : (
                <span className="font-mono-num">Daily at {r.time}</span>
              )}
              <select
                value={r.tone}
                onChange={(e) => update(i, { tone: e.target.value as CalTrackIntervalReminder['tone'] })}
                className="ml-auto px-2.5 py-1 rounded-lg bg-orbit-card border border-white/10 text-white"
              >
                <option value="chime" className="bg-orbit-card">Chime</option>
                <option value="bell" className="bg-orbit-card">Bell</option>
                <option value="pulse" className="bg-orbit-card">Pulse</option>
                <option value="harp" className="bg-orbit-card">Harp</option>
              </select>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const SummaryBody: React.FC<{ ct: CalTrackController }> = ({ ct }) => {
  const { dayTotals, goalSpec } = ct;
  const [coachTip, setCoachTip] = useState('');
  const [loadingTip, setLoadingTip] = useState(false);

  const askCoach = async () => {
    setLoadingTip(true);
    try {
      const text = await askGeminiNutritionCoach(
        `Goal: ${goalSpec.mode.label}, Target: ${goalSpec.targetKcal} kcal, Eaten: ${dayTotals.kcal} kcal, Exercise Burn: ${dayTotals.burnedKcal} kcal, Protein: ${dayTotals.proteinG}/${goalSpec.proteinTargetG}g, Carbs: ${dayTotals.carbsG}/${goalSpec.carbsTargetG}g, Fiber: ${dayTotals.fiberG}/${goalSpec.fiberTargetG}g, Water: ${(dayTotals.waterMl / 1000).toFixed(2)}L.`
      );
      setCoachTip(text);
    } catch (e) {
      setCoachTip(e instanceof Error ? e.message : 'Unable to reach Gemini right now.');
    } finally {
      setLoadingTip(false);
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="rounded-2xl bg-orbit-bg border border-white/8 p-4 grid grid-cols-4 divide-x divide-white/10 text-center font-mono-num">
        <div><div className="text-[10px] text-slate-400">Eaten</div><div className="font-bold text-sm text-white mt-0.5">{dayTotals.kcal}</div></div>
        <div><div className="text-[10px] text-slate-400">Protein</div><div className="font-bold text-sm text-emerald-400 mt-0.5">{dayTotals.proteinG}g</div></div>
        <div><div className="text-[10px] text-slate-400">Fiber</div><div className="font-bold text-sm text-cyan-400 mt-0.5">{dayTotals.fiberG}g</div></div>
        <div><div className="text-[10px] text-slate-400">Net</div><div className="font-bold text-sm text-white mt-0.5">{dayTotals.kcal - dayTotals.burnedKcal - goalSpec.tdee}</div></div>
      </div>

      <div className="divide-y divide-white/8 rounded-2xl bg-orbit-bg border border-white/8 px-4">
        {MEAL_SLOTS.map((slot) => {
          const sItems = dayTotals.items.filter((x) => x.meal === slot);
          const sK = sItems.reduce((a, b) => a + Math.round(b.kcal * (b.qty || 1)), 0);
          const sP = sItems.reduce((a, b) => a + Math.round(b.proteinG * (b.qty || 1)), 0);
          return (
            <div key={slot} className="py-3 flex justify-between text-xs">
              <span className="font-semibold text-white">{slot} ({sItems.length})</span>
              <span className="font-mono-num text-slate-400">{sK} kcal · {sP}g P</span>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        disabled={loadingTip}
        onClick={() => void askCoach()}
        className="orbit-tap w-full py-2.5 rounded-xl bg-indigo-500/18 border border-indigo-500/40 text-indigo-300 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
      >
        {loadingTip ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
        {loadingTip ? 'Asking Gemini Coach...' : 'Get Gemini AI Next-Meal Tip'}
      </button>

      {coachTip && (
        <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 text-xs text-emerald-200 leading-relaxed orbit-enter-card">
          {coachTip}
        </div>
      )}
    </div>
  );
};
