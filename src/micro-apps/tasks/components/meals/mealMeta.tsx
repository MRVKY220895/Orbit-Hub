import React from 'react';
import { Coffee, Moon, Sun, Sunrise } from 'lucide-react';
import type {
  MealSlotKey,
  RecipeIngredient,
  RecipeItem,
  RecipeQtyUnit,
  RecipeStepItem,
} from '../../types';

export const MEAL_TYPE_OPTIONS: RecipeItem['mealType'][] = [
  'Breakfast',
  'Lunch',
  'Dinner',
  'Snack',
  'Festive',
  'Drink / Dessert',
];

export const MEAL_SLOT_KEYS: MealSlotKey[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export const SLOT_LABEL: Record<MealSlotKey, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Supper / Dinner',
  snack: 'Snack',
};

export const RECIPE_UNITS: RecipeQtyUnit[] = [
  '',
  'g',
  'kg',
  'ml',
  'L',
  'nos',
  'tbsp',
  'tsp',
  'cup',
  'pkt',
  'doz',
  'btl',
  'box',
  'bag',
  'pinch',
  'clove',
  'sprig',
  'inch',
];

const VIBE_QTY_RE = /\b(to\s*taste|as\s*needed|as\s*required|handful|little|some|konjam|pinch\s*of|splash|dash|optional|few)\b/i;

/** Authentic Indian FSSAI-style Veg / Non-Veg / Egg / Vegan square indicator mark */
export const DietMark: React.FC<{ diet: RecipeItem['diet']; withLabel?: boolean; className?: string }> = ({
  diet,
  withLabel = false,
  className = '',
}) => {
  const cfg =
    diet === 'veg'
      ? { color: '#16A34A', label: 'Veg', tri: false }
      : diet === 'vegan'
      ? { color: '#059669', label: 'Vegan', tri: false }
      : diet === 'egg'
      ? { color: '#D97706', label: 'Egg', tri: false }
      : { color: '#DC2626', label: 'Non-Veg', tri: true };

  const box = (
    <span
      title={cfg.label}
      aria-label={cfg.label}
      className={`inline-flex items-center justify-center w-3.5 h-3.5 rounded-[3px] shrink-0 ${className}`}
      style={{ border: `1.5px solid ${cfg.color}`, color: cfg.color }}
    >
      {cfg.tri ? (
        <span
          style={{
            width: 0,
            height: 0,
            borderLeft: '3.5px solid transparent',
            borderRight: '3.5px solid transparent',
            borderBottom: '6px solid currentColor',
          }}
        />
      ) : (
        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: cfg.color }} />
      )}
    </span>
  );

  if (!withLabel) return box;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
      {box}
      <span>{cfg.label}</span>
    </span>
  );
};

/** Consistent Meal-Time icon logo: Sunrise (Breakfast), Sun (Lunch), Moon (Supper/Dinner), Cup (Snack) */
export const MealLogo: React.FC<{ meal: string; className?: string }> = ({
  meal,
  className = 'w-3.5 h-3.5 shrink-0',
}) => {
  const key = meal.toLowerCase();
  if (key.includes('break')) return <Sunrise className={className} aria-label="Breakfast" />;
  if (key.includes('lunch')) return <Sun className={className} aria-label="Lunch" />;
  if (key.includes('dinner') || key.includes('supper')) {
    return <Moon className={className} aria-label="Supper / Dinner" />;
  }
  return <Coffee className={className} aria-label="Snack" />;
};

export function shortMealLabel(mealType: string): string {
  const lower = mealType.toLowerCase();
  if (lower.includes('break')) return 'Breakfast';
  if (lower.includes('lunch')) return 'Lunch';
  if (lower.includes('dinner') || lower.includes('supper')) return 'Supper';
  if (lower.includes('fest')) return 'Festive';
  if (lower.includes('drink')) return 'Drink';
  return 'Snack';
}

export function totalMins(r: Pick<RecipeItem, 'prepMins' | 'cookMins'>): number {
  return (Number(r.prepMins) || 0) + (Number(r.cookMins) || 0);
}

export function extractTimerMins(text: string): number | undefined {
  const m = text.match(/\b(\d+(?:\.\d+)?)\s*(?:-\s*(\d+(?:\.\d+)?)\s*)?(?:min(?:ute)?s?|mins)\b/i);
  if (m) {
    const val = Math.max(1, Math.round(Number(m[2] || m[1])));
    return Math.min(240, val);
  }
  const h = text.match(/\b(\d+(?:\.\d+)?)\s*(?:hr|hrs|hour|hours)\b/i);
  if (h) {
    return Math.min(240, Math.max(1, Math.round(Number(h[1]) * 60)));
  }
  return undefined;
}

export function parseStepItems(recipe: Pick<RecipeItem, 'steps' | 'stepItems'>): RecipeStepItem[] {
  if (Array.isArray(recipe.stepItems) && recipe.stepItems.length > 0) {
    return recipe.stepItems.filter((s) => s.text.trim().length > 0);
  }
  return String(recipe.steps || '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:\d+[.):-]|[-*•])\s*/, '').trim())
    .filter(Boolean)
    .map((text) => ({ text, timerMins: extractTimerMins(text) }));
}

export function parseIngredientQtyToken(rawQty: string): {
  qtyValue?: number;
  qtyUnit?: RecipeQtyUnit;
  scalable: boolean;
} {
  const clean = rawQty.trim();
  if (!clean || VIBE_QTY_RE.test(clean)) {
    return { scalable: false };
  }
  // Support fractions like 1/2 kg, 1/4 tsp
  const frac = clean.match(/^(\d+)\s*\/\s*(\d+)\s*([a-zA-Z]*)$/);
  if (frac) {
    const num = Number(frac[1]);
    const den = Number(frac[2]);
    if (den > 0) {
      return {
        qtyValue: Math.round((num / den) * 100) / 100,
        qtyUnit: normalizeRecipeUnit(frac[3]),
        scalable: true,
      };
    }
  }
  const numMatch = clean.match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z]*)$/);
  if (numMatch) {
    return {
      qtyValue: Number(numMatch[1]),
      qtyUnit: normalizeRecipeUnit(numMatch[2]),
      scalable: true,
    };
  }
  return { scalable: false };
}

export function normalizeRecipeUnit(raw: string): RecipeQtyUnit {
  const u = raw.trim().toLowerCase();
  if (!u) return '';
  if (u === 'g' || u === 'gm' || u === 'gms' || u === 'grm' || u === 'gram' || u === 'grams') return 'g';
  if (u === 'kg' || u === 'kgs' || u === 'kilo' || u === 'kilos') return 'kg';
  if (u === 'l' || u === 'ltr' || u === 'ltrs' || u === 'litre' || u === 'liter') return 'L';
  if (u === 'ml') return 'ml';
  if (u === 'tbsp' || u === 'tablespoon' || u === 'tablespoons') return 'tbsp';
  if (u === 'tsp' || u === 'teaspoon' || u === 'teaspoons') return 'tsp';
  if (u === 'cup' || u === 'cups') return 'cup';
  if (u === 'no' || u === 'nos' || u === 'pc' || u === 'pcs' || u === 'piece' || u === 'pieces' || u === 'num') return 'nos';
  if (u === 'pkt' || u === 'pck' || u === 'packet' || u === 'packets') return 'pkt';
  if (u === 'doz' || u === 'dozen') return 'doz';
  if (u === 'btl' || u === 'bottle') return 'btl';
  if (u === 'box') return 'box';
  if (u === 'bag') return 'bag';
  if (u === 'pinch') return 'pinch';
  if (u === 'clove' || u === 'cloves') return 'clove';
  if (u === 'sprig' || u === 'sprigs') return 'sprig';
  if (u === 'inch' || u === 'inches') return 'inch';
  return '';
}

export function fmtScaledQty(ing: RecipeIngredient, scale = 1): string {
  if (ing.scalable === false) return ing.qty || 'to taste';
  const parsed =
    ing.qtyValue !== undefined
      ? { qtyValue: ing.qtyValue, qtyUnit: ing.qtyUnit || '', scalable: true }
      : parseIngredientQtyToken(ing.qty);
  if (!parsed.scalable || parsed.qtyValue === undefined) return ing.qty || '';
  const scaled = Math.round(parsed.qtyValue * scale * 100) / 100;
  const numStr = Number.isInteger(scaled) ? String(scaled) : String(scaled).replace(/\.0+$/, '');
  return parsed.qtyUnit ? `${numStr} ${parsed.qtyUnit}` : numStr;
}

export function formatCountdown(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function needsAdvancePrep(recipe: Pick<RecipeItem, 'steps' | 'stepItems'>): boolean {
  const text = parseStepItems(recipe)
    .map((s) => s.text)
    .join(' ');
  return /\b(overnight|soak|marinat|ferment|chill\s+for\s+\d+\s*hr|rest\s+for\s+\d+\s*hr)\b/i.test(text);
}

export function todayIsoKey(base = new Date()): string {
  return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(
    base.getDate()
  ).padStart(2, '0')}`;
}

export function addDaysIso(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return todayIsoKey(dt);
}

export function startOfWeekMonIso(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const offset = (dt.getDay() + 6) % 7; // Mon=0..Sun=6
  dt.setDate(dt.getDate() - offset);
  return todayIsoKey(dt);
}

export function getWeekDates(weekStartIso: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysIso(weekStartIso, i));
}

export function shortDayLabel(dateKey: string): { day: string; dateNum: string; monthShort: string } {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return {
    day: dt.toLocaleDateString('en-US', { weekday: 'short' }),
    dateNum: String(dt.getDate()),
    monthShort: dt.toLocaleDateString('en-US', { month: 'short' }),
  };
}
