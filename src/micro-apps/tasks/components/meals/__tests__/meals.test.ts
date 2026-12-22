import { describe, expect, it } from 'vitest';
import { mergeTasksDatabases } from '../../../store';
import type { GroceryPantryItem, MealPlanEntry, RecipeItem, TasksDatabase } from '../../../types';
import {
  canonicalIngredientKey,
  computePantryMatch,
  consolidateWeekMissing,
  findMatchingPantryItem,
} from '../ingredientAliases';
import {
  fmtScaledQty,
  parseIngredientQtyToken,
  parseStepItems,
  startOfWeekMonIso,
  totalMins,
} from '../mealMeta';
import { parseRecipeTextLocally } from '../recipeParser';
import { buildCookbookHtml } from '../recipePdfExport';
import { buildIgCaption, buildWhatsAppRecipeText } from '../recipeShareSync';

const makeGrocery = (
  id: string,
  name: string,
  stockStatus: GroceryPantryItem['stockStatus'],
  estPrice?: number
): GroceryPantryItem => ({
  id,
  name,
  qty: '1 kg',
  category: 'Food',
  stockStatus,
  lastCheckedOn: '2026-12-22',
  checked: false,
  estPrice,
  updatedAt: '2026-12-22T00:00:00.000Z',
});

describe('Meal Planner & Recipe Studio (v3.55.0)', () => {
  it('converges concurrent Web + Desktop recipes and mealPlanEntries with empty-shell guard', () => {
    const webDb: TasksDatabase = {
      version: 1,
      tasks: [],
      recipes: [
        {
          id: 'r_web',
          name: 'Chettinad Chicken',
          mealType: 'Dinner',
          diet: 'non-veg',
          prepMins: 15,
          cookMins: 30,
          servings: 2,
          ingredients: [{ name: 'Chicken', qty: '500 g' }],
          steps: 'Simmer 20 min',
          updatedAt: '2026-12-22T10:00:00.000Z',
        },
      ],
      mealPlanEntries: [
        {
          id: 'mp_1',
          date: '2026-12-22',
          slot: 'dinner',
          kind: 'recipe',
          recipeId: 'r_web',
          servings: 2,
          updatedAt: '2026-12-22T10:05:00.000Z',
        },
      ],
      updatedAt: '2026-12-22T10:05:00.000Z',
    };

    const desktopDb: TasksDatabase = {
      version: 1,
      tasks: [],
      recipes: [
        {
          id: 'r_desk',
          name: 'Ven Pongal',
          mealType: 'Breakfast',
          diet: 'veg',
          prepMins: 10,
          cookMins: 20,
          servings: 3,
          ingredients: [{ name: 'Moong Dal', qty: '100 g' }],
          steps: 'Pressure cook 12 min',
          updatedAt: '2026-12-22T10:02:00.000Z',
        },
      ],
      mealPlanEntries: [
        {
          id: 'mp_2',
          date: '2026-12-22',
          slot: 'breakfast',
          kind: 'recipe',
          recipeId: 'r_desk',
          servings: 3,
          updatedAt: '2026-12-22T10:03:00.000Z',
        },
      ],
      creatorProfileHandle: '@vignesh.cooks',
      updatedAt: '2026-12-22T10:03:00.000Z',
    };

    const merged = mergeTasksDatabases(webDb, desktopDb);
    expect(merged.recipes?.map((r) => r.id)).toEqual(['r_desk', 'r_web']);
    expect(merged.mealPlanEntries?.map((e) => `${e.date}::${e.slot}`)).toEqual([
      '2026-12-22::breakfast',
      '2026-12-22::dinner',
    ]);
    expect(merged.creatorProfileHandle).toBe('@vignesh.cooks');

    // Empty remote shell with newer timestamp must NOT wipe local recipes
    const emptyRemote: TasksDatabase = {
      version: 1,
      tasks: [],
      recipes: [],
      updatedAt: '2026-12-22T12:00:00.000Z',
    };
    const safeMerged = mergeTasksDatabases(merged, emptyRemote);
    expect(safeMerged.recipes?.length).toBe(2);
    expect(safeMerged.mealPlanEntries?.length).toBe(2);
  });

  it('matches Tamil/Tanglish ↔ English aliases and converts g↔kg & ml↔L when consolidating missing items', () => {
    expect(canonicalIngredientKey('Thoram parupu')).toBe(canonicalIngredientKey('Toor Dal'));
    expect(canonicalIngredientKey('Soombu')).toBe(canonicalIngredientKey('Fennel Seeds'));
    expect(canonicalIngredientKey('Milagu')).toBe(canonicalIngredientKey('Black Pepper'));
    expect(canonicalIngredientKey('Nala Ennai (Mantra)')).toBe(canonicalIngredientKey('Gingelly Oil'));

    const pantry: GroceryPantryItem[] = [
      makeGrocery('g1', 'Thoram parupu', 'in_pantry'),
      makeGrocery('g2', 'Soombu', 'out_of_stock', 60),
      makeGrocery('g3', 'Nala Ennai (Mantra)', 'running_low', 180),
    ];

    expect(findMatchingPantryItem('Toor Dal', pantry)?.id).toBe('g1');

    const recipes: RecipeItem[] = [
      {
        id: 'r1',
        name: 'Sambar',
        mealType: 'Lunch',
        diet: 'veg',
        prepMins: 10,
        cookMins: 20,
        servings: 2,
        ingredients: [
          { name: 'Toor Dal', qty: '250 g', qtyValue: 250, qtyUnit: 'g', scalable: true },
          { name: 'Fennel Seeds', qty: '600 g', qtyValue: 600, qtyUnit: 'g', scalable: true },
          { name: 'Gingelly Oil', qty: '500 ml', qtyValue: 500, qtyUnit: 'ml', scalable: true },
        ],
        steps: 'Simmer 15 min',
        updatedAt: '2026-12-22T00:00:00.000Z',
      },
      {
        id: 'r2',
        name: 'Pepper Fry',
        mealType: 'Dinner',
        diet: 'non-veg',
        prepMins: 10,
        cookMins: 15,
        servings: 2,
        ingredients: [
          { name: 'Soombu', qty: '0.5 kg', qtyValue: 0.5, qtyUnit: 'kg', scalable: true },
          { name: 'Sesame Oil', qty: '0.7 L', qtyValue: 0.7, qtyUnit: 'L', scalable: true },
          { name: 'Water', qty: '1 cup', scalable: false },
        ],
        steps: 'Roast 5 min',
        updatedAt: '2026-12-22T00:00:00.000Z',
      },
    ];

    expect(computePantryMatch(recipes[0], pantry).ready).toBe(1);

    const plan: MealPlanEntry[] = [
      { id: 'm1', date: '2026-12-22', slot: 'lunch', kind: 'recipe', recipeId: 'r1', servings: 2, updatedAt: '2026-12-22T00:00:00.000Z' },
      { id: 'm2', date: '2026-12-22', slot: 'dinner', kind: 'recipe', recipeId: 'r2', servings: 2, updatedAt: '2026-12-22T00:00:00.000Z' },
    ];
    const diff = consolidateWeekMissing(plan, recipes, pantry);
    expect(diff.inPantry).toEqual(['Thoram parupu']);
    const fennel = diff.missing.find((m) => m.name === 'Soombu');
    const oil = diff.missing.find((m) => m.name === 'Nala Ennai (Mantra)');
    expect(fennel?.qty).toBe('1.1 kg');
    expect(fennel?.qtyUnit).toBe('kg');
    expect(oil?.qty).toBe('1.2 L');
    expect(oil?.qtyUnit).toBe('L');
    expect(diff.estTotalCost).toBe(240);
  });

  it('parses Reel captions locally ($0), locks vibe quantities, extracts step timers & prep-ahead flags', () => {
    const caption = [
      'Spicy Chettinad Chicken by @madras.kitchen',
      'https://www.instagram.com/reel/ABC123/',
      'Serves 4',
      'Ingredients:',
      '- Chicken: 500 g',
      '- Salt to taste',
      '- 1/2 kg shallots',
      'Steps:',
      '1. Marinate overnight with turmeric and curd.',
      '2. Dry roast black pepper and fennel for 3 min.',
      '3. Simmer gently for 15 minutes until gravy thickens.',
    ].join('\n');

    const draft = parseRecipeTextLocally(caption);
    expect(draft.sourcePlatform).toBe('instagram');
    expect(draft.creatorHandle).toBe('@madras.kitchen');
    expect(draft.diet).toBe('non-veg');
    expect(draft.servings).toBe(4);
    expect(draft.hasPrepAhead).toBe(true);
    expect(draft.vibeQtyCount).toBe(1);
    expect(draft.ingredients.some((i) => /^serves\b/i.test(i.name))).toBe(false);
    const salt = draft.ingredients.find((i) => i.name.toLowerCase().includes('salt'));
    expect(salt?.scalable).toBe(false);
    expect(draft.stepItems[1]?.timerMins).toBe(3);
    expect(draft.stepItems[2]?.timerMins).toBe(15);
  });

  it('scales quantities accurately, computes Monday week starts, and safely escapes Cookbook HTML', () => {
    expect(parseIngredientQtyToken('1/2 kg')).toEqual({
      qtyValue: 0.5,
      qtyUnit: 'kg',
      scalable: true,
    });
    expect(fmtScaledQty({ name: 'Dal', qty: '1/2 kg' }, 2)).toBe('1 kg');
    expect(fmtScaledQty({ name: 'Salt', qty: 'to taste', scalable: false }, 4)).toBe('to taste');
    expect(startOfWeekMonIso('2026-12-27')).toBe('2026-12-21'); // Sunday -> Monday
    expect(totalMins({ prepMins: 15, cookMins: 25 })).toBe(40);

    const parsedSteps = parseStepItems({ steps: '1. Soak 20 mins\n2. Boil 10 minutes' });
    expect(parsedSteps[0]?.timerMins).toBe(20);
    expect(parsedSteps[1]?.timerMins).toBe(10);

    const recipe: RecipeItem = {
      id: 'rx',
      name: 'Tom & <Jerry> Masala',
      mealType: 'Dinner',
      diet: 'veg',
      prepMins: 10,
      cookMins: 15,
      servings: 2,
      ingredients: [{ name: 'Paneer', qty: '200 g' }],
      steps: 'Simmer 10 min',
      myTweaks: 'Less oil <script>alert(1)</script>',
      creatorHandle: '@homechef',
      updatedAt: '2026-12-22T00:00:00.000Z',
    };
    const html = buildCookbookHtml([recipe], {
      style: 'standard',
      includeCover: true,
      includeToc: true,
      includeTweaks: true,
      includeCredits: true,
      includeLinks: false,
      creatorHandle: '@homechef',
    });
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('Tom &amp; &lt;Jerry&gt; Masala');
    expect(buildIgCaption(recipe, '@homechef', 'https://orbit-hub-66a1c.web.app/recipe.html#s=abcd1234')).toContain(
      'https://orbit-hub-66a1c.web.app/recipe.html#s=abcd1234'
    );
    expect(buildWhatsAppRecipeText(recipe)).toContain('*Tom & <Jerry> Masala*');
  });
});
