import type {
  ActivityLevel,
  CalTrackFoodItem,
  CalTrackIntervalReminder,
  CalTrackSavedFood,
  CalTrackSettings,
  DietGoalModeId,
  HabitsDatabase,
  MealSlotDiet,
  RunLog,
  WorkoutSession,
} from './types';

export const MEAL_SLOTS: MealSlotDiet[] = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

export interface GoalModeSpec {
  id: DietGoalModeId;
  label: string;
  short: string;
  deltaKcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarLimitG: number;
  sodiumLimitMg: number;
  desc: string;
}

export const CALTRACK_GOAL_MODES: GoalModeSpec[] = [
  {
    id: 'cut',
    label: 'Cut · Weight Loss',
    short: 'Cut · -450',
    deltaKcal: -450,
    proteinG: 155,
    carbsG: 175,
    fatG: 58,
    fiberG: 32,
    sugarLimitG: 36,
    sodiumLimitMg: 2300,
    desc: 'Steady fat loss while preserving lean muscle mass',
  },
  {
    id: 'abs',
    label: 'Abs · Shredded Recomp',
    short: 'Abs · -300',
    deltaKcal: -300,
    proteinG: 165,
    carbsG: 190,
    fatG: 55,
    fiberG: 36,
    sugarLimitG: 30,
    sodiumLimitMg: 2200,
    desc: 'High protein + high fiber satiety for core definition',
  },
  {
    id: 'maintain',
    label: 'Maintain / Recomp',
    short: 'Maintain · 0',
    deltaKcal: 0,
    proteinG: 145,
    carbsG: 260,
    fatG: 70,
    fiberG: 30,
    sugarLimitG: 45,
    sodiumLimitMg: 2300,
    desc: 'Maintenance energy with balanced macro fuel',
  },
  {
    id: 'bulk',
    label: 'Lean Bulk · Surplus',
    short: 'Bulk · +250',
    deltaKcal: 250,
    proteinG: 160,
    carbsG: 340,
    fatG: 78,
    fiberG: 34,
    sugarLimitG: 50,
    sodiumLimitMg: 2500,
    desc: 'Controlled muscle gain minimizing fat spill',
  },
  {
    id: 'gain',
    label: 'Weight Gain · Mass',
    short: 'Gain · +450',
    deltaKcal: 450,
    proteinG: 165,
    carbsG: 385,
    fatG: 85,
    fiberG: 32,
    sugarLimitG: 55,
    sodiumLimitMg: 2600,
    desc: 'Consistent surplus for hardgainers & weight gain',
  },
];

export const DEFAULT_SAVED_FOODS: CalTrackSavedFood[] = [
  { id: 'sf_whey', name: 'Whey Isolate Scoop', meal: 'Snack', kcal: 120, proteinG: 27, carbsG: 2, fatG: 1, fiberG: 0, sugarG: 1, sodiumMg: 110 },
  { id: 'sf_eggs', name: 'Boiled Eggs (3) & Toast', meal: 'Breakfast', kcal: 340, proteinG: 22, carbsG: 24, fatG: 17, fiberG: 4, sugarG: 2, sodiumMg: 310 },
  { id: 'sf_idli', name: 'Idli (3) & Sambar', meal: 'Breakfast', kcal: 330, proteinG: 11, carbsG: 62, fatG: 4, fiberG: 7, sugarG: 3, sodiumMg: 540 },
  { id: 'sf_dosa', name: 'Plain Dosa & Chutney', meal: 'Breakfast', kcal: 290, proteinG: 6, carbsG: 45, fatG: 9, fiberG: 3, sugarG: 2, sodiumMg: 420 },
  { id: 'sf_chicken_rice', name: 'Grilled Chicken Rice Bowl', meal: 'Lunch', kcal: 620, proteinG: 48, carbsG: 64, fatG: 16, fiberG: 7, sugarG: 4, sodiumMg: 580 },
  { id: 'sf_oats', name: 'Whey Oats & Chia Berries', meal: 'Breakfast', kcal: 465, proteinG: 36, carbsG: 54, fatG: 11, fiberG: 10, sugarG: 9, sodiumMg: 190 },
  { id: 'sf_paneer', name: 'Paneer Tikka & 2 Phulka', meal: 'Dinner', kcal: 540, proteinG: 32, carbsG: 48, fatG: 22, fiberG: 8, sugarG: 5, sodiumMg: 640 },
  { id: 'sf_yogurt', name: 'Greek Yogurt & Almonds', meal: 'Snack', kcal: 245, proteinG: 21, carbsG: 12, fatG: 12, fiberG: 3, sugarG: 7, sodiumMg: 95 },
  { id: 'sf_fish', name: 'Fish Curry & Brown Rice', meal: 'Dinner', kcal: 560, proteinG: 41, carbsG: 54, fatG: 18, fiberG: 6, sugarG: 3, sodiumMg: 520 },
];

export const DEFAULT_CALTRACK_REMINDERS: CalTrackIntervalReminder[] = [
  { id: 'ctr_water', title: 'Hydration (250 ml)', mode: 'interval', everyMin: 90, tone: 'chime', enabled: true },
  { id: 'ctr_protein', title: 'Protein Target Check', mode: 'interval', everyMin: 240, tone: 'bell', enabled: true },
  { id: 'ctr_dinner', title: 'Dinner Log Window', mode: 'fixed', everyMin: 1440, time: '20:30', tone: 'pulse', enabled: true },
  { id: 'ctr_fiber', title: 'Fiber & Micros Wrap-up', mode: 'fixed', everyMin: 1440, time: '21:15', tone: 'harp', enabled: false },
];

export function getEffectiveCalTrackSettings(db?: Pick<HabitsDatabase, 'calTrackSettings' | 'bodyStats'>): CalTrackSettings {
  const existing = db?.calTrackSettings;
  let inferredMode: DietGoalModeId = 'cut';
  const planGoal = db?.bodyStats?.plan?.goalType;
  if (planGoal === 'muscle_gain') inferredMode = 'bulk';
  else if (planGoal === 'recomp' || planGoal === 'strength' || planGoal === 'general_health' || planGoal === 'endurance') {
    inferredMode = 'maintain';
  }
  return {
    goalModeId: existing?.goalModeId || inferredMode,
    waterTargetCups: Math.min(20, Math.max(4, existing?.waterTargetCups || 8)),
    customFoods: existing?.customFoods || [],
    reminders: existing?.reminders && existing.reminders.length > 0 ? existing.reminders : DEFAULT_CALTRACK_REMINDERS,
    syncWaterToHabits: existing?.syncWaterToHabits ?? false,
  };
}

const ACT_MULT: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
};

export interface CalTrackGoalSpec {
  mode: GoalModeSpec;
  bmr: number;
  tdee: number;
  targetKcal: number;
  proteinTargetG: number;
  carbsTargetG: number;
  fatTargetG: number;
  fiberTargetG: number;
}

export function computeCalTrackGoalSpec(opts: {
  goalModeId: DietGoalModeId;
  weightKg?: number;
  heightCm?: number;
  age?: number;
  sex?: 'male' | 'female';
  activityLevel?: ActivityLevel;
  overrideCalories?: number;
  overrideProteinG?: number;
}): CalTrackGoalSpec {
  const mode = CALTRACK_GOAL_MODES.find((m) => m.id === opts.goalModeId) || CALTRACK_GOAL_MODES[0];
  const w = opts.weightKg && opts.weightKg > 25 ? opts.weightKg : 74;
  const h = opts.heightCm && opts.heightCm >= 100 ? opts.heightCm : 174;
  const age = opts.age && opts.age >= 13 ? opts.age : 28;
  const sex = opts.sex || 'male';
  const act = opts.activityLevel || 'moderate';

  const bmr = Math.round(10 * w + 6.25 * h - 5 * age + (sex === 'female' ? -161 : 5));
  const tdee = Math.round(bmr * ACT_MULT[act]);
  const floor = sex === 'female' ? 1250 : 1500;
  const targetKcal = opts.overrideCalories && opts.overrideCalories >= floor
    ? Math.round(opts.overrideCalories)
    : Math.max(floor, tdee + mode.deltaKcal);

  const proteinTargetG = opts.overrideProteinG && opts.overrideProteinG >= 40
    ? Math.round(opts.overrideProteinG)
    : mode.proteinG;

  // Scale carbs & fat proportionally if targetKcal diverges significantly from baseline
  const remKcal = Math.max(300, targetKcal - proteinTargetG * 4);
  const fatTargetG = Math.round((remKcal * 0.28) / 9);
  const carbsTargetG = Math.round((remKcal * 0.72) / 4);

  return {
    mode,
    bmr,
    tdee,
    targetKcal,
    proteinTargetG,
    carbsTargetG: opts.overrideCalories ? carbsTargetG : mode.carbsG,
    fatTargetG: opts.overrideCalories ? fatTargetG : mode.fatG,
    fiberTargetG: mode.fiberG,
  };
}

/** Auto-calculates daily exercise kcal burn directly from logged Gym sessions + Runs! */
export function computeActivityBurnForDate(
  dateKey: string,
  sessions: WorkoutSession[],
  runs: RunLog[],
  weightKg = 74
): number {
  const safeW = weightKg > 25 ? weightKg : 74;
  const gymBurn = sessions
    .filter((s) => s.date === dateKey)
    .reduce((sum, s) => {
      const base = Math.max(10, s.durationMin) * 6.5;
      const volBonus = Math.min(220, s.totalVolumeKg * 0.015);
      return sum + base + volBonus;
    }, 0);
  const runBurn = runs
    .filter((r) => r.date === dateKey)
    .reduce((sum, r) => sum + r.distanceKm * safeW * 1.036, 0);
  return Math.round(gymBurn + runBurn);
}

export interface CalTrackDayTotals {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  sodiumMg: number;
  burnedKcal: number;
  waterCups: number;
  waterMl: number;
  items: CalTrackFoodItem[];
}

export function computeCalTrackDayTotals(
  dateKey: string,
  logs: CalTrackFoodItem[],
  waterCupsMap: Record<string, number>,
  sessions: WorkoutSession[],
  runs: RunLog[],
  weightKg = 74
): CalTrackDayTotals {
  const items = logs.filter((x) => x.date === dateKey);
  const sum = items.reduce(
    (a, it) => {
      const m = it.qty > 0 ? it.qty : 1;
      return {
        kcal: a.kcal + Math.round(it.kcal * m),
        proteinG: a.proteinG + Math.round(it.proteinG * m),
        carbsG: a.carbsG + Math.round(it.carbsG * m),
        fatG: a.fatG + Math.round(it.fatG * m),
        fiberG: a.fiberG + Math.round((it.fiberG || 0) * m),
        sugarG: a.sugarG + Math.round((it.sugarG || 0) * m),
        sodiumMg: a.sodiumMg + Math.round((it.sodiumMg || 0) * m),
      };
    },
    { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0, sugarG: 0, sodiumMg: 0 }
  );
  const waterCups = Math.max(0, waterCupsMap[dateKey] ?? 0);
  return {
    ...sum,
    burnedKcal: computeActivityBurnForDate(dateKey, sessions, runs, weightKg),
    waterCups,
    waterMl: waterCups * 250,
    items,
  };
}

/** Fast offline nutrition estimator for everyday Indian & global meals when AI is unavailable */
export const OFFLINE_FOOD_LEXICON: Array<{
  re: RegExp;
  label: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  fib: number;
  sug: number;
  sod: number;
}> = [
  { re: /\bidli|idly\b/i, label: 'Idli', kcal: 58, p: 2, c: 12, f: 0.4, fib: 1, sug: 0, sod: 80 },
  { re: /\bmasala\s*dosa\b/i, label: 'Masala Dosa', kcal: 295, p: 6, c: 46, f: 10, fib: 4, sug: 2, sod: 460 },
  { re: /\bdosa|dosai\b/i, label: 'Dosa', kcal: 165, p: 4, c: 28, f: 4, fib: 1.5, sug: 1, sod: 210 },
  { re: /\bchapati|chappathi|roti|phulka\b/i, label: 'Chapati', kcal: 105, p: 3.5, c: 19, f: 2, fib: 2.5, sug: 0.5, sod: 90 },
  { re: /\bparotta|paratha\b/i, label: 'Parotta / Paratha', kcal: 260, p: 5, c: 34, f: 11, fib: 2, sug: 1, sod: 280 },
  { re: /\bpongal\b/i, label: 'Pongal (bowl)', kcal: 290, p: 7, c: 40, f: 11, fib: 3, sug: 1, sod: 360 },
  { re: /\bupma\b/i, label: 'Upma (bowl)', kcal: 240, p: 6, c: 36, f: 8, fib: 3, sug: 1.5, sod: 340 },
  { re: /\bpoha|aval\b/i, label: 'Poha (bowl)', kcal: 230, p: 5, c: 39, f: 6, fib: 3, sug: 2, sod: 260 },
  { re: /\bvadai|vada\b/i, label: 'Vada', kcal: 135, p: 4, c: 14, f: 7, fib: 2, sug: 0.5, sod: 190 },
  { re: /\bsambar\b/i, label: 'Sambar (bowl)', kcal: 120, p: 5, c: 18, f: 3, fib: 4, sug: 3, sod: 320 },
  { re: /\bcoconut\s*chutney|chutney\b/i, label: 'Coconut Chutney (tbsp)', kcal: 48, p: 0.8, c: 2.5, f: 4, fib: 1, sug: 0.8, sod: 85 },
  { re: /\bghee\b/i, label: 'Ghee (tsp)', kcal: 45, p: 0, c: 0, f: 5, fib: 0, sug: 0, sod: 0 },
  { re: /\boil|olive\s*oil|gingelly\s*oil\b/i, label: 'Cooking oil (tsp)', kcal: 40, p: 0, c: 0, f: 4.5, fib: 0, sug: 0, sod: 0 },
  { re: /\bbutter\b/i, label: 'Butter (tsp)', kcal: 36, p: 0, c: 0, f: 4, fib: 0, sug: 0, sod: 30 },
  { re: /\begg\s*white/i, label: 'Egg white', kcal: 17, p: 3.6, c: 0.2, f: 0.1, fib: 0, sug: 0, sod: 55 },
  { re: /\begg\b/i, label: 'Boiled egg', kcal: 74, p: 6.3, c: 0.4, f: 5, fib: 0, sug: 0, sod: 62 },
  { re: /\bwhey|protein\s*shake\b/i, label: 'Whey scoop', kcal: 120, p: 25, c: 2.5, f: 1.5, fib: 0, sug: 1, sod: 110 },
  { re: /\bchicken\s*biryani|biryani\b/i, label: 'Biryani (plate)', kcal: 540, p: 26, c: 64, f: 20, fib: 3, sug: 3, sod: 760 },
  { re: /\bchicken\b/i, label: 'Cooked chicken', kcal: 220, p: 34, c: 0, f: 8, fib: 0, sug: 0, sod: 260 },
  { re: /\bfish\b/i, label: 'Fish fillet / curry', kcal: 210, p: 28, c: 3, f: 9, fib: 0.5, sug: 1, sod: 290 },
  { re: /\bprawn|shrimp\b/i, label: 'Prawns', kcal: 140, p: 24, c: 2, f: 3, fib: 0, sug: 0, sod: 310 },
  { re: /\bmutton|lamb\b/i, label: 'Mutton', kcal: 290, p: 26, c: 2, f: 20, fib: 0, sug: 0, sod: 240 },
  { re: /\bpaneer\b/i, label: 'Paneer', kcal: 260, p: 18, c: 4, f: 20, fib: 0, sug: 1, sod: 120 },
  { re: /\brice\b/i, label: 'Cooked rice (cup)', kcal: 205, p: 4, c: 45, f: 0.5, fib: 0.8, sug: 0, sod: 5 },
  { re: /\boats|oatmeal\b/i, label: 'Oats (serving)', kcal: 190, p: 7, c: 32, f: 3.5, fib: 5, sug: 1, sod: 10 },
  { re: /\bbanana\b/i, label: 'Banana', kcal: 105, p: 1.3, c: 27, f: 0.4, fib: 3, sug: 14, sod: 1 },
  { re: /\bmilk\b/i, label: 'Milk (cup)', kcal: 140, p: 8, c: 12, f: 7, fib: 0, sug: 12, sod: 105 },
  { re: /\bsugar|jaggery\b/i, label: 'Sugar / Jaggery (tsp)', kcal: 20, p: 0, c: 5, f: 0, fib: 0, sug: 5, sod: 0 },
  { re: /\bcoffee\b/i, label: 'Milk coffee', kcal: 80, p: 3, c: 9, f: 3.5, fib: 0, sug: 8, sod: 45 },
  { re: /\btea|chai\b/i, label: 'Milk tea / Chai', kcal: 70, p: 2.5, c: 9, f: 2.5, fib: 0, sug: 8, sod: 35 },
  { re: /\bcurd|yogurt|raita\b/i, label: 'Curd / Yogurt', kcal: 110, p: 8, c: 8, f: 4, fib: 0, sug: 6, sod: 75 },
  { re: /\bdal|lentil|kootu\b/i, label: 'Dal / Lentil (bowl)', kcal: 180, p: 11, c: 27, f: 3.5, fib: 7, sug: 2, sod: 290 },
  { re: /\btoast|bread\b/i, label: 'Whole wheat toast', kcal: 85, p: 3.5, c: 15, f: 1.2, fib: 2, sug: 2, sod: 140 },
  { re: /\balmond|nuts|peanut\b/i, label: 'Almonds / Nuts', kcal: 165, p: 6, c: 6, f: 14, fib: 3.5, sug: 1, sod: 2 },
  { re: /\bapple\b/i, label: 'Apple', kcal: 95, p: 0.5, c: 25, f: 0.3, fib: 4.5, sug: 19, sod: 2 },
];

export function computeAtwaterKcal(proteinG: number, carbsG: number, fatG: number): number {
  return Math.max(0, Math.round(proteinG * 4 + carbsG * 4 + fatG * 9));
}

export function normalizeFoodKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export interface ReusableFoodEntry extends CalTrackSavedFood {
  origin: 'history' | 'favorite' | 'preset';
  timesLogged: number;
  lastDate?: string;
  lastQty: number;
}

/**
 * Builds a deduplicated, frequency-sorted reusable library combining:
 * 1) Past logged meals from calTrackLogs (remembers photo, calibrated macros, ingredients, unitLabel, lastQty)
 * 2) User Favorites (customFoods)
 * 3) Built-in South Indian & high-protein Presets
 */
export function buildReusableFoodLibrary(
  logs: CalTrackFoodItem[],
  customFoods: CalTrackSavedFood[] = [],
  presets: CalTrackSavedFood[] = DEFAULT_SAVED_FOODS
): ReusableFoodEntry[] {
  const byKey = new Map<string, ReusableFoodEntry>();

  // First pass: past logs sorted newest-first so latest calibration & photo win
  const sortedLogs = [...logs].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  for (const it of sortedLogs) {
    const key = normalizeFoodKey(it.name);
    if (!key) continue;
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, {
        id: `hist_${it.id}`,
        name: it.name,
        meal: it.meal,
        unitLabel: it.unitLabel,
        ingredientsText: it.ingredientsText,
        kcal: it.kcal,
        proteinG: it.proteinG,
        carbsG: it.carbsG,
        fatG: it.fatG,
        fiberG: it.fiberG,
        sugarG: it.sugarG,
        sodiumMg: it.sodiumMg,
        photoDataUrl: it.photoDataUrl,
        origin: 'history',
        timesLogged: 1,
        lastDate: it.date,
        lastQty: it.qty > 0 ? it.qty : 1,
      });
    } else {
      prev.timesLogged += 1;
      if (!prev.photoDataUrl && it.photoDataUrl) prev.photoDataUrl = it.photoDataUrl;
      if (!prev.ingredientsText && it.ingredientsText) prev.ingredientsText = it.ingredientsText;
      if (!prev.unitLabel && it.unitLabel) prev.unitLabel = it.unitLabel;
    }
  }

  // Merge user favorites (wins over older uncalibrated preset, enriches history count)
  for (const fav of customFoods) {
    const key = normalizeFoodKey(fav.name);
    if (!key) continue;
    const prev = byKey.get(key);
    byKey.set(key, {
      ...fav,
      origin: 'favorite',
      timesLogged: prev?.timesLogged || 0,
      lastDate: prev?.lastDate,
      lastQty: prev?.lastQty || 1,
      photoDataUrl: fav.photoDataUrl || prev?.photoDataUrl,
      ingredientsText: fav.ingredientsText || prev?.ingredientsText,
      unitLabel: fav.unitLabel || prev?.unitLabel,
    });
  }

  // Merge built-in presets only when absent
  for (const p of presets) {
    const key = normalizeFoodKey(p.name);
    if (!byKey.has(key)) {
      byKey.set(key, {
        ...p,
        origin: 'preset',
        timesLogged: 0,
        lastQty: 1,
      });
    }
  }

  return Array.from(byKey.values()).sort((a, b) => {
    const rank = (o: ReusableFoodEntry['origin']) => (o === 'history' ? 0 : o === 'favorite' ? 1 : 2);
    if (b.timesLogged !== a.timesLogged) return b.timesLogged - a.timesLogged;
    if (rank(a.origin) !== rank(b.origin)) return rank(a.origin) - rank(b.origin);
    return (b.lastDate || '').localeCompare(a.lastDate || '');
  });
}

export function estimateMealOffline(text: string): {
  title: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  sodiumMg: number;
  matched: string[];
  breakdown: Array<{ name: string; kcal: number; proteinG: number }>;
} {
  const parts = text.split(/[,+&\n;]|\band\b/i).map((s) => s.trim()).filter(Boolean);
  let kcal = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;
  let fiberG = 0;
  let sugarG = 0;
  let sodiumMg = 0;
  const matched: string[] = [];
  const breakdown: Array<{ name: string; kcal: number; proteinG: number }> = [];

  for (const part of parts) {
    const qtyMatch = part.match(/(\d+(?:\.\d+)?)\s*(?:x|×|pcs?|pieces?|tbsp|tsp|cup|cups|bowl|bowls|scoop|scoops|slice|slices)?\s*/i);
    const leadingQty = part.match(/^\s*(\d+(?:\.\d+)?)/);
    const rawNum = leadingQty ? parseFloat(leadingQty[1]) : qtyMatch && /\b(tbsp|tsp|idli|idly|dosa|egg|chapati|roti|phulka|vada|vadai|slice|banana|apple)\b/i.test(part) ? parseFloat(qtyMatch[1]) : 1;
    const mult = Number.isFinite(rawNum) ? Math.min(12, Math.max(0.25, rawNum)) : 1;
    const hit = OFFLINE_FOOD_LEXICON.find((f) => f.re.test(part));
    if (hit) {
      const k = Math.round(hit.kcal * mult);
      const pr = Math.round(hit.p * mult * 10) / 10;
      kcal += hit.kcal * mult;
      proteinG += hit.p * mult;
      carbsG += hit.c * mult;
      fatG += hit.f * mult;
      fiberG += hit.fib * mult;
      sugarG += hit.sug * mult;
      sodiumMg += hit.sod * mult;
      const lbl = `${mult !== 1 ? `${mult}× ` : ''}${hit.label}`;
      matched.push(lbl);
      breakdown.push({ name: lbl, kcal: k, proteinG: Math.round(pr) });
    }
  }

  return {
    title: text.trim().slice(0, 56) || 'Custom Meal',
    kcal: Math.round(kcal),
    proteinG: Math.round(proteinG),
    carbsG: Math.round(carbsG),
    fatG: Math.round(fatG),
    fiberG: Math.round(fiberG),
    sugarG: Math.round(sugarG),
    sodiumMg: Math.round(sodiumMg),
    matched,
    breakdown,
  };
}

/**
 * Offline calibration using recipe name + listed ingredients.
 * Computes delta against current estimate so the user sees exactly what changed!
 */
export function calibrateMealOffline(opts: {
  title: string;
  ingredientsText: string;
  current?: { kcal: number; proteinG: number; carbsG: number; fatG: number; fiberG: number; sugarG?: number; sodiumMg?: number };
}): {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  sodiumMg: number;
  note: string;
  breakdown: Array<{ name: string; kcal: number; proteinG: number }>;
} {
  const sourceText = opts.ingredientsText.trim() || opts.title.trim();
  const est = estimateMealOffline(sourceText);
  if (est.kcal <= 0) {
    const base = opts.current || { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0, sugarG: 0, sodiumMg: 0 };
    return {
      kcal: base.kcal,
      proteinG: base.proteinG,
      carbsG: base.carbsG,
      fatG: base.fatG,
      fiberG: base.fiberG,
      sugarG: base.sugarG || 0,
      sodiumMg: base.sodiumMg || 0,
      note: 'No matching offline ingredients found — list items like "3 idli, 1 sambar, 1 tbsp chutney" or connect Gemini AI.',
      breakdown: [],
    };
  }
  const prevK = opts.current?.kcal || 0;
  const prevF = opts.current?.fatG || 0;
  const dK = est.kcal - prevK;
  const dF = est.fatG - prevF;
  const deltaPrefix =
    prevK > 0
      ? `${dK >= 0 ? '+' : ''}${dK} kcal${dF !== 0 ? `, ${dF >= 0 ? '+' : ''}${dF}g fat` : ''} · `
      : '';
  return {
    kcal: est.kcal,
    proteinG: est.proteinG,
    carbsG: est.carbsG,
    fatG: est.fatG,
    fiberG: est.fiberG,
    sugarG: est.sugarG,
    sodiumMg: est.sodiumMg,
    note: `${deltaPrefix}Offline check matched ${est.matched.join(', ')}.`,
    breakdown: est.breakdown,
  };
}

export function inferMealSlotByHour(hour = new Date().getHours()): MealSlotDiet {
  if (hour >= 5 && hour < 11) return 'Breakfast';
  if (hour >= 11 && hour < 16) return 'Lunch';
  if (hour >= 16 && hour < 19) return 'Snack';
  return 'Dinner';
}
