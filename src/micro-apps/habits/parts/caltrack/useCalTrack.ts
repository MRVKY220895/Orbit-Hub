import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { playReminderTone } from '../../../../core/reminderNotifier';
import { loadTasksDB } from '../../../tasks/store';
import type { RecipeItem } from '../../../tasks/types';
import {
  DEFAULT_SAVED_FOODS,
  buildReusableFoodLibrary,
  computeCalTrackDayTotals,
  computeCalTrackGoalSpec,
  estimateMealOffline,
  getEffectiveCalTrackSettings,
  normalizeFoodKey,
  type ReusableFoodEntry,
} from '../../caltrackEngine';
import { dateKeyOffset } from '../../fitnessAnalytics';
import { toDateKey } from '../../store';
import type {
  CalTrackFoodItem,
  CalTrackIntervalReminder,
  CalTrackSavedFood,
  CalTrackSettings,
  DietGoalModeId,
  HabitsDatabase,
  MealSlotDiet,
} from '../../types';

export type CalTrackSheetState =
  | null
  | { kind: 'scan'; defaultSlot?: MealSlotDiet }
  | { kind: 'add_food'; defaultSlot?: MealSlotDiet; initialTab?: 'ai' | 'reuse' | 'manual'; prefillItem?: ReusableFoodEntry }
  | { kind: 'edit_food'; item: CalTrackFoodItem }
  | { kind: 'goals' }
  | { kind: 'micros' }
  | { kind: 'bmi' }
  | { kind: 'reminders' }
  | { kind: 'summary' };

interface UseCalTrackArgs {
  profileId: string;
  db: HabitsDatabase | null;
  persistPatch: (updater: (curr: HabitsDatabase) => HabitsDatabase) => Promise<void>;
  showToast: (msg: string) => void;
  latestWeightKg?: number;
}

export function useCalTrack({
  profileId,
  db,
  persistPatch,
  showToast,
  latestWeightKg,
}: UseCalTrackArgs) {
  const [dayOffset, setDayOffset] = useState(0); // 0 = today, -1 = yesterday, ...
  const [selectedChartIdx, setSelectedChartIdx] = useState(6);
  const [calSheet, setCalSheet] = useState<CalTrackSheetState>(null);
  const [plannerRecipes, setPlannerRecipes] = useState<Array<{ id: string; name: string; meal: MealSlotDiet; estKcal: number; estProtein: number }>>([]);
  const [waterBurstCup, setWaterBurstCup] = useState<number | null>(null);
  const firedRef = useRef<Set<string>>(new Set());

  const todayKey = toDateKey(new Date());
  const activeDateKey = useMemo(() => dateKeyOffset(dayOffset), [dayOffset]);
  const settings = useMemo(() => getEffectiveCalTrackSettings(db || undefined), [db]);

  const activeWeight = latestWeightKg || db?.bodyStats?.plan?.startWeightKg || 74;

  const goalSpec = useMemo(
    () =>
      computeCalTrackGoalSpec({
        goalModeId: settings.goalModeId,
        weightKg: activeWeight,
        heightCm: db?.bodyStats?.heightCm,
        age: db?.bodyStats?.age,
        sex: db?.bodyStats?.sex,
        activityLevel: db?.bodyStats?.activityLevel,
        overrideCalories: db?.bodyStats?.plan?.dailyCaloriesKcal,
        overrideProteinG: db?.bodyStats?.plan?.dailyProteinG,
      }),
    [settings.goalModeId, activeWeight, db?.bodyStats]
  );

  const dayTotals = useMemo(
    () =>
      computeCalTrackDayTotals(
        activeDateKey,
        db?.calTrackLogs || [],
        db?.calTrackWaterCups || {},
        db?.workoutSessions || [],
        db?.runs || [],
        activeWeight
      ),
    [activeDateKey, db?.calTrackLogs, db?.calTrackWaterCups, db?.workoutSessions, db?.runs, activeWeight]
  );

  const weekData = useMemo(() => {
    const logs = db?.calTrackLogs || [];
    const cups = db?.calTrackWaterCups || {};
    const sessions = db?.workoutSessions || [];
    const runs = db?.runs || [];
    const arr: Array<{ dateKey: string; label: string; short: string; kcal: number; proteinG: number; burned: number }> = [];
    for (let i = -6; i <= 0; i++) {
      const dk = dateKeyOffset(i);
      const d = new Date(`${dk}T00:00:00`);
      const tot = computeCalTrackDayTotals(dk, logs, cups, sessions, runs, activeWeight);
      arr.push({
        dateKey: dk,
        label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        short: d.toLocaleDateString('en-IN', { weekday: 'narrow' }),
        kcal: tot.kcal,
        proteinG: tot.proteinG,
        burned: tot.burnedKcal,
      });
    }
    return arr;
  }, [db?.calTrackLogs, db?.calTrackWaterCups, db?.workoutSessions, db?.runs, activeWeight]);

  const savedFoods = useMemo(
    () => [...(settings.customFoods || []), ...DEFAULT_SAVED_FOODS],
    [settings.customFoods]
  );

  const reusableLibrary = useMemo(
    () => buildReusableFoodLibrary(db?.calTrackLogs || [], settings.customFoods || [], DEFAULT_SAVED_FOODS),
    [db?.calTrackLogs, settings.customFoods]
  );

  // Pull recipes from Life Desk -> Meal Planner for 1-tap logging
  const loadPlannerRecipes = useCallback(async () => {
    try {
      const tdb = await loadTasksDB(profileId);
      const mapped = (tdb.recipes || [])
        .filter((r: RecipeItem) => !r.deletedAt && r.name)
        .slice(0, 12)
        .map((r: RecipeItem) => {
          const ingText = (r.ingredients || []).slice(0, 6).map((x) => `${x.qty || ''} ${x.name}`).join(', ');
          const est = estimateMealOffline(ingText || r.name);
          const mealSlot: MealSlotDiet =
            r.mealType === 'Breakfast'
              ? 'Breakfast'
              : r.mealType === 'Lunch'
              ? 'Lunch'
              : r.mealType === 'Dinner'
              ? 'Dinner'
              : 'Snack';
          const perServingKcal = Math.max(180, Math.round((est.kcal || 380) / Math.max(1, r.servings > 3 ? 2 : 1)));
          const perServingP = Math.max(6, Math.round((est.proteinG || 16) / Math.max(1, r.servings > 3 ? 2 : 1)));
          return {
            id: r.id,
            name: r.name,
            meal: mealSlot,
            estKcal: perServingKcal,
            estProtein: perServingP,
          };
        });
      setPlannerRecipes(mapped);
    } catch {
      setPlannerRecipes([]);
    }
  }, [profileId]);

  useEffect(() => {
    if (calSheet?.kind === 'add_food') {
      void loadPlannerRecipes();
    }
  }, [calSheet?.kind, loadPlannerRecipes]);

  // Lightweight live interval reminder watcher while Orbit Hub is open
  useEffect(() => {
    const reminders = settings.reminders || [];
    if (!reminders.some((r) => r.enabled)) return;
    const id = window.setInterval(() => {
      const now = new Date();
      const nowMs = now.getTime();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const today = toDateKey(now);

      for (const r of reminders) {
        if (!r.enabled) continue;
        if (r.mode === 'fixed' && r.time === hhmm) {
          const key = `${r.id}_${today}_${hhmm}`;
          if (!firedRef.current.has(key)) {
            firedRef.current.add(key);
            playReminderTone(r.tone);
            showToast(`Reminder: ${r.title}`);
          }
        } else if (r.mode === 'interval' && r.everyMin >= 15) {
          const bucket = Math.floor(nowMs / (r.everyMin * 60_000));
          const key = `${r.id}_${bucket}`;
          if (!firedRef.current.has(key) && r.lastTriggeredAt) {
            const elapsedMin = (nowMs - new Date(r.lastTriggeredAt).getTime()) / 60_000;
            if (elapsedMin >= r.everyMin) {
              firedRef.current.add(key);
              playReminderTone(r.tone);
              showToast(`Reminder: ${r.title}`);
            }
          }
        }
      }
    }, 45_000);
    return () => window.clearInterval(id);
  }, [settings.reminders, showToast]);

  // Sync diet totals cleanly back into db.dailyWellness so Stats (Goals vs Plan vs Achieved) stays live!
  const syncDailyWellnessPatch = (curr: HabitsDatabase, dateKey: string, nextLogs: CalTrackFoodItem[], nextCupsMap: Record<string, number>) => {
    const tot = computeCalTrackDayTotals(
      dateKey,
      nextLogs,
      nextCupsMap,
      curr.workoutSessions,
      curr.runs,
      activeWeight
    );
    return {
      ...(curr.dailyWellness || {}),
      [dateKey]: {
        ...(curr.dailyWellness?.[dateKey] || {}),
        caloriesKcal: tot.kcal,
        proteinG: tot.proteinG,
        waterL: Math.round((tot.waterMl / 1000) * 100) / 100,
      },
    };
  };

  const logFoodItem = useCallback(
    async (
      payload: Omit<CalTrackFoodItem, 'id' | 'date' | 'createdAt'>,
      saveToFavorites = false
    ) => {
      const entry: CalTrackFoodItem = {
        ...payload,
        id: `cf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        date: activeDateKey,
        qty: payload.qty > 0 ? payload.qty : 1,
        time:
          payload.time ||
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        createdAt: new Date().toISOString(),
      };
      await persistPatch((curr) => {
        const nextLogs = [entry, ...(curr.calTrackLogs || [])];
        const nextCups = curr.calTrackWaterCups || {};
        const curSettings = getEffectiveCalTrackSettings(curr);
        let nextCustomFoods = curSettings.customFoods || [];
        if (saveToFavorites) {
          const favKey = normalizeFoodKey(payload.name);
          const fav: CalTrackSavedFood = {
            id: `fav_${Date.now().toString(36)}`,
            name: payload.name,
            meal: payload.meal,
            unitLabel: payload.unitLabel,
            ingredientsText: payload.ingredientsText,
            kcal: payload.kcal,
            proteinG: payload.proteinG,
            carbsG: payload.carbsG,
            fatG: payload.fatG,
            fiberG: payload.fiberG,
            sugarG: payload.sugarG,
            sodiumMg: payload.sodiumMg,
            photoDataUrl: payload.photoDataUrl,
          };
          nextCustomFoods = [
            fav,
            ...nextCustomFoods.filter((x) => normalizeFoodKey(x.name) !== favKey),
          ].slice(0, 36);
        }
        return {
          ...curr,
          calTrackLogs: nextLogs,
          calTrackSettings: saveToFavorites
            ? { ...curSettings, customFoods: nextCustomFoods }
            : curr.calTrackSettings,
          dailyWellness: syncDailyWellnessPatch(curr, activeDateKey, nextLogs, nextCups),
        };
      });
      showToast(`Logged ${payload.name} to ${payload.meal}`);
    },
    [activeDateKey, persistPatch, showToast, activeWeight]
  );

  const updateFoodItem = useCallback(
    async (
      id: string,
      patch: Partial<Omit<CalTrackFoodItem, 'id' | 'date' | 'createdAt'>>,
      saveToFavorites = false
    ) => {
      await persistPatch((curr) => {
        let updatedItem: CalTrackFoodItem | null = null;
        const nextLogs = (curr.calTrackLogs || []).map((it) => {
          if (it.id !== id) return it;
          updatedItem = {
            ...it,
            ...patch,
            qty: patch.qty !== undefined && patch.qty > 0 ? Math.min(20, patch.qty) : it.qty,
          };
          return updatedItem;
        });
        const curSettings = getEffectiveCalTrackSettings(curr);
        let nextCustomFoods = curSettings.customFoods || [];
        if (saveToFavorites && updatedItem) {
          const item = updatedItem as CalTrackFoodItem;
          const favKey = normalizeFoodKey(item.name);
          const fav: CalTrackSavedFood = {
            id: `fav_${Date.now().toString(36)}`,
            name: item.name,
            meal: item.meal,
            unitLabel: item.unitLabel,
            ingredientsText: item.ingredientsText,
            kcal: item.kcal,
            proteinG: item.proteinG,
            carbsG: item.carbsG,
            fatG: item.fatG,
            fiberG: item.fiberG,
            sugarG: item.sugarG,
            sodiumMg: item.sodiumMg,
            photoDataUrl: item.photoDataUrl,
          };
          nextCustomFoods = [
            fav,
            ...nextCustomFoods.filter((x) => normalizeFoodKey(x.name) !== favKey),
          ].slice(0, 36);
        }
        return {
          ...curr,
          calTrackLogs: nextLogs,
          calTrackSettings: saveToFavorites
            ? { ...curSettings, customFoods: nextCustomFoods }
            : curr.calTrackSettings,
          dailyWellness: syncDailyWellnessPatch(
            curr,
            activeDateKey,
            nextLogs,
            curr.calTrackWaterCups || {}
          ),
        };
      });
      showToast('Meal updated & macros recalculated');
    },
    [activeDateKey, persistPatch, showToast, activeWeight]
  );

  const updateFoodQty = useCallback(
    async (id: string, qty: number) => {
      const safeQty = Math.min(10, Math.max(0.25, qty));
      await persistPatch((curr) => {
        const nextLogs = (curr.calTrackLogs || []).map((it) =>
          it.id === id ? { ...it, qty: safeQty } : it
        );
        return {
          ...curr,
          calTrackLogs: nextLogs,
          dailyWellness: syncDailyWellnessPatch(
            curr,
            activeDateKey,
            nextLogs,
            curr.calTrackWaterCups || {}
          ),
        };
      });
    },
    [activeDateKey, persistPatch, activeWeight]
  );

  const deleteFoodItem = useCallback(
    async (id: string) => {
      await persistPatch((curr) => {
        const nextLogs = (curr.calTrackLogs || []).filter((it) => it.id !== id);
        return {
          ...curr,
          calTrackLogs: nextLogs,
          dailyWellness: syncDailyWellnessPatch(
            curr,
            activeDateKey,
            nextLogs,
            curr.calTrackWaterCups || {}
          ),
        };
      });
      showToast('Food removed');
    },
    [activeDateKey, persistPatch, showToast, activeWeight]
  );

  const setWaterCups = useCallback(
    async (targetCup: number) => {
      const cur = dayTotals.waterCups;
      const nextCount = cur === targetCup ? Math.max(0, targetCup - 1) : targetCup;
      setWaterBurstCup(targetCup);
      window.setTimeout(() => setWaterBurstCup(null), 260);
      await persistPatch((curr) => {
        const nextCups = { ...(curr.calTrackWaterCups || {}), [activeDateKey]: nextCount };
        const nextSettings = getEffectiveCalTrackSettings(curr);
        let nextHabits = curr.habits;
        if (nextSettings.syncWaterToHabits && nextCount >= nextSettings.waterTargetCups) {
          nextHabits = curr.habits.map((h) => {
            if (!/water|hydrat/i.test(h.name) || h.completedDates.includes(activeDateKey)) return h;
            return { ...h, completedDates: [...h.completedDates, activeDateKey] };
          });
        }
        return {
          ...curr,
          habits: nextHabits,
          calTrackWaterCups: nextCups,
          dailyWellness: syncDailyWellnessPatch(curr, activeDateKey, curr.calTrackLogs || [], nextCups),
        };
      });
    },
    [activeDateKey, dayTotals.waterCups, persistPatch, activeWeight]
  );

  const updateSettings = useCallback(
    async (patch: Partial<CalTrackSettings>) => {
      await persistPatch((curr) => ({
        ...curr,
        calTrackSettings: {
          ...getEffectiveCalTrackSettings(curr),
          ...patch,
        },
      }));
    },
    [persistPatch]
  );

  const setGoalMode = useCallback(
    async (goalModeId: DietGoalModeId) => {
      await updateSettings({ goalModeId });
      setCalSheet(null);
      const spec = computeCalTrackGoalSpec({
        goalModeId,
        weightKg: activeWeight,
        heightCm: db?.bodyStats?.heightCm,
      });
      showToast(`Diet mode: ${spec.mode.label}`);
    },
    [updateSettings, activeWeight, db?.bodyStats?.heightCm, showToast]
  );

  const updateReminders = useCallback(
    async (next: CalTrackIntervalReminder[]) => {
      await updateSettings({ reminders: next });
    },
    [updateSettings]
  );

  const updateBmiProfile = useCallback(
    async (patch: { heightCm?: number; goalWeightKg?: number; weightKg?: number }) => {
      await persistPatch((curr) => {
        const nextWeights =
          patch.weightKg && patch.weightKg > 20
            ? [
                {
                  id: `bw_${Date.now().toString(36)}`,
                  date: todayKey,
                  weightKg: patch.weightKg,
                },
                ...curr.bodyWeights.filter((b) => b.date !== todayKey),
              ].sort((a, b) => b.date.localeCompare(a.date))
            : curr.bodyWeights;
        return {
          ...curr,
          bodyWeights: nextWeights,
          bodyStats: {
            ...(curr.bodyStats || {}),
            ...(patch.heightCm !== undefined ? { heightCm: patch.heightCm } : {}),
            ...(patch.goalWeightKg !== undefined ? { goalWeightKg: patch.goalWeightKg } : {}),
          },
        };
      });
      showToast('BMI & target updated');
    },
    [persistPatch, todayKey]
  );

  return {
    activeDateKey,
    activeWeight,
    calSheet,
    dayOffset,
    dayTotals,
    deleteFoodItem,
    goalSpec,
    logFoodItem,
    plannerRecipes,
    reusableLibrary,
    savedFoods,
    selectedChartIdx,
    setCalSheet,
    setDayOffset,
    setGoalMode,
    setSelectedChartIdx,
    setWaterCups,
    settings,
    todayKey,
    updateBmiProfile,
    updateFoodItem,
    updateFoodQty,
    updateReminders,
    updateSettings,
    waterBurstCup,
    weekData,
  };
}

export type CalTrackController = ReturnType<typeof useCalTrack>;
