import React, { useState } from 'react';
import {
  Loader2,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { playReminderTone } from '../../../../core/reminderNotifier';
import {
  CALTRACK_GOAL_MODES,
  MEAL_SLOTS,
  type ReusableFoodEntry,
} from '../../caltrackEngine';
import { askGeminiNutritionCoach } from '../../caltrackAi';
import type { CalTrackIntervalReminder, MealSlotDiet } from '../../types';
import { CalTrackMealComposer, type ComposedMealPayload } from './CalTrackMealComposer';
import { CalTrackReusePicker } from './CalTrackReusePicker';
import type { CalTrackController } from './useCalTrack';

export const CalTrackSheets: React.FC<{ ct: CalTrackController }> = ({ ct }) => {
  const {
    activeWeight,
    calSheet,
    dayTotals,
    goalSpec,
    logFoodItem,
    plannerRecipes,
    reusableLibrary,
    setCalSheet,
    setGoalMode,
    settings,
    updateBmiProfile,
    updateFoodItem,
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
      case 'edit_food':
        return 'Edit & AI Calibrate Meal';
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

  const handleLog = async (payload: ComposedMealPayload, saveFav: boolean) => {
    await logFoodItem(payload, saveFav);
    setCalSheet(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 orbit-backdrop-in"
      onClick={() => setCalSheet(null)}
    >
      <div
        role="dialog"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[88vh] rounded-t-3xl sm:rounded-2xl bg-orbit-card border-t sm:border border-white/10 shadow-2xl flex flex-col overflow-hidden orbit-sheet-in"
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
            <CalTrackMealComposer
              defaultSlot={calSheet.defaultSlot || 'Lunch'}
              showAiBanner
              onSubmit={handleLog}
            />
          )}

          {calSheet.kind === 'add_food' && (
            <AddFoodTabbedBody
              defaultSlot={calSheet.defaultSlot || 'Lunch'}
              initialTab={calSheet.initialTab || (calSheet.prefillItem ? 'manual' : 'ai')}
              initialPrefill={calSheet.prefillItem}
              library={reusableLibrary}
              plannerRecipes={plannerRecipes}
              onSubmit={handleLog}
            />
          )}

          {calSheet.kind === 'edit_food' && (
            <CalTrackMealComposer
              defaultSlot={calSheet.item.meal}
              editingItem={calSheet.item}
              onSubmit={async (payload, saveFav) => {
                await updateFoodItem(calSheet.item.id, payload, saveFav);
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
                Tip: Gemini Photo Scan &amp; AI Re-check estimate fiber, sugar, and sodium automatically for every meal.
              </p>
            </div>
          )}

          {calSheet.kind === 'bmi' && (
            <BmiBody
              activeWeight={activeWeight}
              heightCm={goalSpec.bmr ? Math.round((goalSpec.bmr - 5 + 140 - 10 * activeWeight) / 6.25) : 174}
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

          {calSheet.kind === 'summary' && <SummaryBody ct={ct} />}
        </div>
      </div>
    </div>
  );
};

const AddFoodTabbedBody: React.FC<{
  defaultSlot: MealSlotDiet;
  initialTab: 'ai' | 'reuse' | 'manual';
  initialPrefill?: ReusableFoodEntry;
  library: ReusableFoodEntry[];
  plannerRecipes: Array<{ id: string; name: string; meal: MealSlotDiet; estKcal: number; estProtein: number }>;
  onSubmit: (payload: ComposedMealPayload, saveFav: boolean) => Promise<void>;
}> = ({ defaultSlot, initialTab, initialPrefill, library, plannerRecipes, onSubmit }) => {
  const [subTab, setSubTab] = useState<'ai' | 'reuse' | 'manual'>(initialTab);
  const [prefill, setPrefill] = useState<ReusableFoodEntry | undefined>(initialPrefill);

  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-orbit-bg border border-white/10">
        {(
          [
            ['ai', 'AI & Smart'],
            ['reuse', 'Reuse History'],
            ['manual', 'Manual'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`orbit-tap py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer ${
              subTab === id
                ? 'bg-emerald-500/18 text-emerald-300 border border-emerald-500/40'
                : 'text-slate-400 hover:text-white border border-transparent'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === 'reuse' ? (
        <CalTrackReusePicker
          library={library}
          plannerRecipes={plannerRecipes}
          defaultSlot={defaultSlot}
          onPickToScale={(entry) => {
            setPrefill(entry);
            setSubTab('manual');
          }}
          onQuickLog={(entry) => {
            void onSubmit(
              {
                meal: defaultSlot || entry.meal,
                name: entry.name,
                qty: entry.lastQty || 1,
                unitLabel: entry.unitLabel,
                ingredientsText: entry.ingredientsText,
                kcal: entry.kcal,
                proteinG: entry.proteinG,
                carbsG: entry.carbsG,
                fatG: entry.fatG,
                fiberG: entry.fiberG,
                sugarG: entry.sugarG || 0,
                sodiumMg: entry.sodiumMg || 0,
                photoDataUrl: entry.photoDataUrl,
                source: entry.origin === 'preset' ? 'saved' : 'saved',
              },
              false
            );
          }}
        />
      ) : (
        <CalTrackMealComposer
          key={subTab === 'ai' ? 'ai_new' : prefill?.id || 'manual_new'}
          defaultSlot={defaultSlot}
          showAiBanner={subTab === 'ai'}
          prefill={subTab === 'manual' ? prefill : undefined}
          onSubmit={onSubmit}
        />
      )}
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
            className="absolute top-1 w-3 h-4 rounded-full bg-white border-2 border-orbit-bg shadow transition-[left] duration-300"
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

  if (coachTip) {
    return (
      <div key="summary_coach" className="orbit-stage-next space-y-3.5">
        <button
          type="button"
          onClick={() => setCoachTip('')}
          className="orbit-tap inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-400 hover:underline cursor-pointer"
        >
          ← Back to daily totals
        </button>
        <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 space-y-2">
          <div className="text-xs font-bold text-emerald-400 inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Gemini AI Next-Meal Tip
          </div>
          <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">{coachTip}</p>
        </div>
        <button
          type="button"
          disabled={loadingTip}
          onClick={() => void askCoach()}
          className="orbit-tap w-full py-2.5 rounded-xl bg-orbit-bg border border-white/10 text-slate-200 font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          {loadingTip ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-indigo-400" />}
          {loadingTip ? 'Refreshing...' : 'Generate Another Tip'}
        </button>
      </div>
    );
  }

  return (
    <div key="summary_totals" className="orbit-stage-prev space-y-3.5">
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
    </div>
  );
};
