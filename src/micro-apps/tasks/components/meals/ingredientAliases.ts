import type { GroceryPantryItem, GroceryQtyUnit, MealPlanEntry, RecipeIngredient, RecipeItem, RecipeQtyUnit } from '../../types';
import { normalizeGroceryKey } from '../homeshop/groceryMaster';
import { parseIngredientQtyToken } from './mealMeta';

/**
 * Bidirectional Tamil/Tanglish ↔ English household ingredient alias map.
 * Ensures recipes using "Toor Dal" or "Fennel Seeds" match pantry items like
 * "Thoram parupu" or "Soombu" accurately!
 */
const ALIAS_GROUPS: string[][] = [
  ['toor dal', 'thoram parupu', 'thooram paruppu', 'tuvaram paruppu', 'thuvaram paruppu', 'arhar dal', 'pigeon pea'],
  ['urad dal', 'ulutham parupu', 'ulundhu', 'ulunthu', 'black gram'],
  ['chana dal', 'kadala parupu', 'kadalai paruppu', 'bengal gram'],
  ['moong dal', 'siru parupu', 'paasi paruppu', 'pasi paruppu', 'green gram'],
  ['roasted chana', 'udachakadalai', 'pottukadalai', 'dalia'],
  ['chickpeas', 'kondakadalai', 'chana', 'kabuli chana'],
  ['peanuts', 'verkadalai', 'groundnuts', 'roasted peanuts'],
  ['black pepper', 'peppercorns', 'black peppercorns', 'milagu', 'pepper'],
  ['cumin', 'cumin seeds', 'seeragam', 'jeera'],
  ['fennel', 'fennel seeds', 'soombu', 'sombu', 'saunf'],
  ['mustard', 'mustard seeds', 'kadugu', 'rai'],
  ['fenugreek', 'fenugreek seeds', 'venthayam', 'vendhayam', 'methi seeds'],
  ['poppy seeds', 'kasakasaka', 'kasakasa', 'khus khus'],
  ['cardamom', 'elakai', 'elaichi'],
  ['tamarind', 'puli', 'imli'],
  ['asafoetida', 'perungayam', 'hing'],
  ['turmeric', 'turmeric powder', 'manjal tool', 'manjal thool', 'haldi'],
  ['chilli powder', 'red chilli powder', 'thani milagai thool', 'milagai thool', 'kashmiri chilli'],
  ['dry red chilli', 'kaanja milagai', 'red chillies', 'dry chilli'],
  ['sambar powder', 'saambar podi', 'sambar podi'],
  ['idli podi', 'idili milaga podi', 'milagai podi'],
  ['gingelly oil', 'sesame oil', 'nala ennai', 'nallennai', 'nala ennai mantra'],
  ['cooking oil', 'oil', 'refined oil', 'sunflower oil'],
  ['salt', 'uppu', 'table salt', 'sea salt'],
  ['sugar', 'sarkarai', 'cheeni'],
  ['garlic', 'poondu', 'garlic cloves'],
  ['shallots', 'small onion', 'small onions', 'chinna vengayam', 'sambar onion'],
  ['onion', 'onions', 'big onion', 'vengayam'],
  ['tomato', 'tomatoes', 'thakkali'],
  ['rice', 'saapadu arisi', 'raw rice', 'pachcha arisi', 'sona masoori', 'boiled rice'],
  ['idli rice', 'idili arisi'],
  ['biryani rice', 'biriyani arisi', 'basmati rice', 'seeraga samba'],
  ['rice flour', 'arisi maavu'],
  ['wheat flour', 'atta', 'kothuma maavu', 'godhumai maavu'],
  ['semolina', 'rava', 'sooji'],
  ['vermicelli', 'semiya', 'sevai'],
  ['tea powder', 'tea thool', 'chai patti'],
  ['chicken masala', 'chiken masala'],
  ['mutton masala', 'mutton masala'],
  ['garam masala', 'kari masal', 'kari masala'],
  ['biryani masala', 'briyani masala'],
  ['green chilli', 'pachai milagai', 'green chillies'],
  ['curry leaves', 'karuveppilai', 'kadi patta'],
  ['coriander', 'coriander leaves', 'kothamalli', 'cilantro'],
  ['lemon', 'lime', 'elumichai'],
  ['milk', 'paal'],
  ['curd', 'yogurt', 'thayir'],
  ['ghee', 'nei'],
  ['butter', 'vennai'],
  ['water', 'tannir'],
];

const ALIAS_LOOKUP = new Map<string, string>();
for (const group of ALIAS_GROUPS) {
  const canonical = normalizeGroceryKey(group[0]);
  for (const term of group) {
    ALIAS_LOOKUP.set(normalizeGroceryKey(term), canonical);
  }
}

export function canonicalIngredientKey(rawName: string): string {
  // Strip parenthetical hints like "Shallots (Chinna Vengayam)" before matching
  const stripped = rawName.replace(/\([^)]*\)/g, ' ').trim();
  const baseKey = normalizeGroceryKey(stripped || rawName);
  if (ALIAS_LOOKUP.has(baseKey)) return ALIAS_LOOKUP.get(baseKey)!;

  // Also check parenthetical contents directly!
  const parenMatch = rawName.match(/\(([^)]+)\)/);
  if (parenMatch) {
    const pKey = normalizeGroceryKey(parenMatch[1]);
    if (ALIAS_LOOKUP.has(pKey)) return ALIAS_LOOKUP.get(pKey)!;
  }

  // Fallback substring check for common multi-word pantry entries (e.g. "Nala Ennai (Mantra)")
  for (const [alias, canonical] of ALIAS_LOOKUP.entries()) {
    if (alias.length >= 4 && (baseKey.includes(alias) || alias.includes(baseKey))) {
      return canonical;
    }
  }
  return baseKey;
}

export function findMatchingPantryItem(
  ingredientName: string,
  groceryItems: GroceryPantryItem[]
): GroceryPantryItem | undefined {
  const target = canonicalIngredientKey(ingredientName);
  if (!target) return undefined;
  return groceryItems.find((g) => canonicalIngredientKey(g.name) === target);
}

export interface PantryMatchSummary {
  ready: number;
  total: number;
  pct: number;
  allReady: boolean;
  missingNames: string[];
}

export function computePantryMatch(
  recipe: Pick<RecipeItem, 'ingredients'>,
  groceryItems: GroceryPantryItem[]
): PantryMatchSummary {
  const total = recipe.ingredients.length;
  let ready = 0;
  const missingNames: string[] = [];
  for (const ing of recipe.ingredients) {
    const hit = findMatchingPantryItem(ing.name, groceryItems);
    if (hit && hit.stockStatus === 'in_pantry') {
      ready++;
    } else if (/^\s*(water|ice)\s*$/i.test(ing.name)) {
      ready++;
    } else {
      missingNames.push(ing.name);
    }
  }
  const pct = total > 0 ? Math.round((ready / total) * 100) : 0;
  return {
    ready,
    total,
    pct,
    allReady: total > 0 && ready === total,
    missingNames,
  };
}

/** Normalize g <-> kg and ml <-> L so week totals add up cleanly (e.g., 500 g + 1 kg = 1.5 kg) */
function toBaseUnit(qty: number, unit: RecipeQtyUnit): { value: number; unit: RecipeQtyUnit } {
  if (unit === 'kg') return { value: qty * 1000, unit: 'g' };
  if (unit === 'L') return { value: qty * 1000, unit: 'ml' };
  return { value: qty, unit };
}

function fromBaseUnit(value: number, unit: RecipeQtyUnit): { value: number; unit: RecipeQtyUnit } {
  if (unit === 'g' && value >= 1000) return { value: Math.round((value / 1000) * 100) / 100, unit: 'kg' };
  if (unit === 'ml' && value >= 1000) return { value: Math.round((value / 1000) * 100) / 100, unit: 'L' };
  return { value: Math.round(value * 100) / 100, unit };
}

export interface ConsolidatedGroceryLine {
  key: string;
  name: string;
  qty: string;
  qtyValue?: number;
  qtyUnit?: GroceryQtyUnit;
  estPrice?: number;
  fromRecipes: string[];
  existingId?: string;
}

export interface WeekDiffResult {
  missing: ConsolidatedGroceryLine[];
  inPantry: string[];
  estTotalCost: number;
}

export function consolidateWeekMissing(
  entries: MealPlanEntry[],
  recipes: RecipeItem[],
  groceryItems: GroceryPantryItem[]
): WeekDiffResult {
  const recipeById = new Map(recipes.filter((r) => !r.deletedAt).map((r) => [r.id, r]));
  const inPantrySet = new Set<string>();
  const agg = new Map<
    string,
    {
      name: string;
      baseQty?: number;
      baseUnit?: RecipeQtyUnit;
      rawNotes: string[];
      recipes: Set<string>;
      existing?: GroceryPantryItem;
    }
  >();

  for (const entry of entries) {
    if (entry.deletedAt || entry.kind !== 'recipe' || !entry.recipeId) continue;
    const recipe = recipeById.get(entry.recipeId);
    if (!recipe) continue;
    const scale = (entry.servings || recipe.servings || 1) / Math.max(1, recipe.servings || 1);

    for (const ing of recipe.ingredients) {
      if (/^\s*(water|ice)\s*$/i.test(ing.name)) continue;
      const key = canonicalIngredientKey(ing.name);
      if (!key) continue;
      const existing = findMatchingPantryItem(ing.name, groceryItems);
      if (existing && existing.stockStatus === 'in_pantry') {
        inPantrySet.add(existing.name);
        continue;
      }

      const prev = agg.get(key) || {
        name: existing?.name || ing.name,
        rawNotes: [],
        recipes: new Set<string>(),
        existing,
      };
      prev.recipes.add(recipe.name);

      const parsed = getScalableNumeric(ing);
      if (parsed) {
        const base = toBaseUnit(parsed.value * scale, parsed.unit);
        if (prev.baseQty === undefined) {
          prev.baseQty = base.value;
          prev.baseUnit = base.unit;
        } else if (prev.baseUnit === base.unit) {
          prev.baseQty += base.value;
        } else {
          const disp = fromBaseUnit(base.value, base.unit);
          prev.rawNotes.push(`${disp.value} ${disp.unit}`.trim());
        }
      } else if (ing.qty.trim()) {
        if (!prev.rawNotes.includes(ing.qty.trim())) prev.rawNotes.push(ing.qty.trim());
      }
      agg.set(key, prev);
    }
  }

  let estTotalCost = 0;
  const missing: ConsolidatedGroceryLine[] = Array.from(agg.entries())
    .map(([key, row]) => {
      let qty = '';
      let qtyValue: number | undefined;
      let qtyUnit: GroceryQtyUnit | undefined;

      if (row.baseQty !== undefined && row.baseUnit !== undefined) {
        const nice = fromBaseUnit(row.baseQty, row.baseUnit);
        qty = nice.unit ? `${nice.value} ${nice.unit}` : String(nice.value);
        qtyValue = nice.value;
        const groceryAllowed: GroceryQtyUnit[] = ['kg', 'g', 'L', 'ml', 'nos', 'pkt', 'doz', 'btl', 'box', 'bag'];
        if (groceryAllowed.includes(nice.unit as GroceryQtyUnit)) {
          qtyUnit = nice.unit as GroceryQtyUnit;
        }
      } else {
        qty = row.rawNotes.join(' + ');
      }

      const estPrice =
        row.existing?.estPrice && row.existing.estPrice > 0 ? row.existing.estPrice : undefined;
      if (estPrice) estTotalCost += estPrice;

      return {
        key,
        name: row.name,
        qty,
        qtyValue,
        qtyUnit,
        estPrice,
        fromRecipes: Array.from(row.recipes),
        existingId: row.existing?.id,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    missing,
    inPantry: Array.from(inPantrySet).sort((a, b) => a.localeCompare(b)),
    estTotalCost: Math.round(estTotalCost * 100) / 100,
  };
}

function getScalableNumeric(ing: RecipeIngredient): { value: number; unit: RecipeQtyUnit } | null {
  if (ing.scalable === false) return null;
  if (ing.qtyValue !== undefined && Number.isFinite(ing.qtyValue)) {
    return { value: ing.qtyValue, unit: ing.qtyUnit || '' };
  }
  const p = parseIngredientQtyToken(ing.qty);
  if (p.scalable && p.qtyValue !== undefined) {
    return { value: p.qtyValue, unit: p.qtyUnit || '' };
  }
  return null;
}
