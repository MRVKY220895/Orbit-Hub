import React, { useMemo, useRef, useState } from 'react';
import { FileDown, Plus, Search } from 'lucide-react';
import type { GroceryPantryItem, RecipeItem } from '../../types';
import { computePantryMatch } from './ingredientAliases';
import { DietMark, MealLogo, shortMealLabel, totalMins } from './mealMeta';
import { RecipeDetailPanel } from './RecipeDetailPanel';

interface RecipesVaultPanelProps {
  recipes: RecipeItem[];
  groceryItems: GroceryPantryItem[];
  isMobile: boolean;
  onOpenImport: () => void;
  onOpenPdfAll: (filtered: RecipeItem[]) => void;
  onOpenDetailMobile: (recipe: RecipeItem) => void;
  onStartCook: (recipe: RecipeItem) => void;
  onEditAll: (recipe: RecipeItem) => void;
  onDuplicate: (recipe: RecipeItem) => void;
  onExportPdfSingle: (recipe: RecipeItem) => void;
  onDelete: (recipe: RecipeItem) => void;
  onMissingToGrocery: (recipe: RecipeItem) => void;
}

export const RecipesVaultPanel: React.FC<RecipesVaultPanelProps> = ({
  recipes,
  groceryItems,
  isMobile,
  onOpenImport,
  onOpenPdfAll,
  onOpenDetailMobile,
  onStartCook,
  onEditAll,
  onDuplicate,
  onExportPdfSingle,
  onDelete,
  onMissingToGrocery,
}) => {
  const [search, setSearch] = useState('');
  const [mealFilter, setMealFilter] = useState<'all' | 'break' | 'lunch' | 'dinner' | 'snack'>('all');
  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'vegan' | 'egg' | 'non-veg' | 'cookable' | 'ready'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detailRef = useRef<HTMLDivElement | null>(null);

  const activeRecipes = useMemo(() => recipes.filter((r) => !r.deletedAt), [recipes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeRecipes.filter((r) => {
      const match = computePantryMatch(r, groceryItems);
      if (dietFilter === 'ready' && !match.allReady) return false;
      if (dietFilter === 'cookable' && match.pct < 80) return false;
      if (dietFilter !== 'all' && dietFilter !== 'ready' && dietFilter !== 'cookable' && r.diet !== dietFilter) return false;
      if (mealFilter !== 'all') {
        const ml = r.mealType.toLowerCase();
        if (mealFilter === 'dinner' && !ml.includes('dinner') && !ml.includes('supper')) return false;
        if (mealFilter !== 'dinner' && !ml.includes(mealFilter)) return false;
      }
      if (q) {
        const hay = `${r.name} ${r.cuisine || ''} ${r.creatorHandle || ''} ${r.sourcePlatform || ''} ${r.ingredients
          .map((i) => i.name)
          .join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeRecipes, groceryItems, search, mealFilter, dietFilter]);

  const selectedRecipe =
    !isMobile && selectedId ? activeRecipes.find((r) => r.id === selectedId) || null : null;

  const handleCardClick = (r: RecipeItem) => {
    if (isMobile) {
      onOpenDetailMobile(r);
    } else {
      setSelectedId((prev) => {
        const next = prev === r.id ? null : r.id;
        if (next) {
          requestAnimationFrame(() => {
            detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          });
        }
        return next;
      });
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Search + Compact Meal/Diet Dropdown Filters + Import/PDF Actions */}
      <div className="p-3 rounded-2xl bg-orbit-card border border-white/8 space-y-2.5 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search recipe, ingredient, cuisine, @creator..."
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500/50 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2">
          <select
            aria-label="Filter by meal time"
            value={mealFilter}
            onChange={(e) => setMealFilter(e.target.value as typeof mealFilter)}
            className="px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200 cursor-pointer"
          >
            <option value="all">Meal: All</option>
            <option value="break">Breakfast</option>
            <option value="lunch">Lunch</option>
            <option value="dinner">Supper / Dinner</option>
            <option value="snack">Snack</option>
          </select>

          <select
            aria-label="Filter by diet"
            value={dietFilter}
            onChange={(e) => setDietFilter(e.target.value as typeof dietFilter)}
            className="px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200 cursor-pointer"
          >
            <option value="all">Diet: All</option>
            <option value="veg">Veg</option>
            <option value="vegan">Vegan</option>
            <option value="egg">Egg</option>
            <option value="non-veg">Non-Veg</option>
            <option value="cookable">Cookable Now (80%+)</option>
            <option value="ready">100% Ready in Pantry</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 sm:ml-auto">
          <button
            type="button"
            onClick={() => onOpenPdfAll(filtered)}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer transition"
          >
            <FileDown className="w-3.5 h-3.5" /> PDF
          </button>
          <button
            type="button"
            onClick={onOpenImport}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer transition"
          >
            <Plus className="w-3.5 h-3.5" /> Import / Add
          </button>
        </div>
      </div>

      {/* Recipe Tile Grid (Compact, Zero IG Button, Click to Open Details!) */}
      {filtered.length === 0 ? (
        <div className="p-8 rounded-2xl bg-orbit-card border border-dashed border-white/10 text-center space-y-2 text-xs text-slate-400">
          <p className="font-semibold text-slate-200">
            {activeRecipes.length === 0
              ? 'No recipes saved yet.'
              : 'No recipes match your search/filters.'}
          </p>
          <p>
            Paste an Instagram Reel or YouTube Short caption, upload a PDF cookbook, or snap a recipe card.
          </p>
          <button
            type="button"
            onClick={onOpenImport}
            className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Import First Recipe
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((r) => {
            const match = computePantryMatch(r, groceryItems);
            const isSelected = !isMobile && selectedId === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => handleCardClick(r)}
                className={`w-full text-left p-3.5 rounded-2xl bg-orbit-card border transition cursor-pointer space-y-2 text-xs ${
                  isSelected
                    ? 'border-emerald-500/60 ring-1 ring-emerald-500/30'
                    : 'border-white/8 hover:border-emerald-500/35'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <DietMark diet={r.diet} />
                    <h4 className="text-sm font-bold text-white truncate">{r.name}</h4>
                  </div>
                  <span
                    title={r.mealType}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-orbit-bg border border-white/6 text-[10.5px] text-slate-300 shrink-0"
                  >
                    <MealLogo meal={r.mealType} className="w-3 h-3" />
                    <span>{shortMealLabel(r.mealType)}</span>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 font-mono-num">
                  <span>
                    {r.prepMins || 0}m + {r.cookMins || 0}m ={' '}
                    <strong className="text-white">{totalMins(r)}m</strong> · {r.servings}s
                    {r.rating ? ` · ★${r.rating}` : ''}
                  </span>
                  <span
                    className={`font-semibold shrink-0 px-1.5 py-0.5 rounded-md border text-[10.5px] font-mono-num lining-nums tabular-nums ${
                      match.pct >= 80
                        ? 'text-emerald-400 bg-emerald-500/12 border-emerald-500/30'
                        : match.pct >= 50
                        ? 'text-amber-300 bg-amber-500/10 border-amber-500/25'
                        : 'text-slate-300 bg-white/5 border-white/10'
                    }`}
                  >
                    {match.ready}/{match.total} · {match.pct}%
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span className="truncate">
                    {r.cuisine || r.sourcePlatform || 'Home Recipe'}
                    {r.creatorHandle ? ` · ${r.creatorHandle}` : ''}
                  </span>
                  <span
                    className={`font-semibold shrink-0 ${
                      isSelected ? 'text-emerald-400' : 'text-indigo-300'
                    }`}
                  >
                    {isMobile ? 'Open →' : isSelected ? 'Viewing below ↓' : 'View details'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Desktop: Selected Recipe Detail opens BELOW the search bar & recipe cards */}
      {!isMobile && selectedRecipe && (
        <div ref={detailRef}>
          <RecipeDetailPanel
            recipe={selectedRecipe}
            groceryItems={groceryItems}
            onClose={() => setSelectedId(null)}
            onStartCook={onStartCook}
            onEditAll={onEditAll}
            onDuplicate={onDuplicate}
            onExportPdf={onExportPdfSingle}
            onDelete={(r) => {
              setSelectedId(null);
              onDelete(r);
            }}
            onMissingToGrocery={onMissingToGrocery}
          />
        </div>
      )}
    </div>
  );
};
