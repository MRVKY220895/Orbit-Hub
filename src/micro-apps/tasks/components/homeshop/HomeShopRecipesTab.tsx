import React from 'react';
import { Clock, Utensils, Plus, Trash2, ExternalLink, Package, Pencil, X, Link2, Flame, Loader2 } from 'lucide-react';
import type { RecipeItem } from '../../types';
import type { HomeShopController } from './useHomeShop';

export const HomeShopRecipesTab: React.FC<{ ctx: HomeShopController }> = ({ ctx }) => {
  const { editingRId, handleFetchRecipeUrl, handleSaveRecipe, handleSendMissingIngredientsToGrocery, onSaveRecipes, openCookMode, rDiet, rDietFilter, rFetchingUrl, rIngredientsRaw, rLink, rMeal, rName, rPrep, rServings, rSteps, recipes, resetRecipeForm, setRDiet, setRDietFilter, setRIngredientsRaw, setRLink, setRMeal, setRName, setRPrep, setRServings, setRSteps, startEditRecipe, subTab } = ctx;
  return (
    <>
      {subTab === 'recipes' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveRecipe}
            className="p-4 rounded-2xl bg-orbit-card border border-white/8 space-y-2.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-6 gap-2">
              <input
                value={rName}
                onChange={(e) => setRName(e.target.value)}
                placeholder="Recipe Name (e.g. Paneer Butter Masala)"
                className="sm:col-span-2 px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                required
              />
              <select
                value={rMeal}
                onChange={(e) => setRMeal(e.target.value as RecipeItem['mealType'])}
                className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200"
              >
                <option>Breakfast</option>
                <option>Lunch</option>
                <option>Dinner</option>
                <option>Snack</option>
                <option>Festive</option>
                <option>Drink / Dessert</option>
              </select>
              <select
                value={rDiet}
                onChange={(e) => setRDiet(e.target.value as RecipeItem['diet'])}
                className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200"
              >
                <option value="veg">Veg</option>
                <option value="non-veg">Non-Veg</option>
                <option value="egg">Egg</option>
                <option value="vegan">Vegan</option>
              </select>
              <input
                type="number"
                value={rPrep}
                onChange={(e) => setRPrep(e.target.value)}
                placeholder="Mins"
                className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
              />
              <input
                type="number"
                value={rServings}
                onChange={(e) => setRServings(e.target.value)}
                placeholder="Servings"
                className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <textarea
                rows={3}
                value={rIngredientsRaw}
                onChange={(e) => setRIngredientsRaw(e.target.value)}
                placeholder={'Ingredients (one per line: Name - Qty)\nPaneer - 250g\nTomatoes - 3\nButter - 2 tbsp'}
                className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white font-mono-num"
              />
              <textarea
                rows={3}
                value={rSteps}
                onChange={(e) => setRSteps(e.target.value)}
                placeholder={'Steps (one step per line for Cook Mode!)\n1. Sauté onions & tomatoes\n2. Blend into smooth gravy\n3. Simmer with paneer for 8 mins'}
                className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={rLink}
                onChange={(e) => setRLink(e.target.value)}
                placeholder="YouTube / Blog Recipe Link (optional)"
                className="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200"
              />
              {rLink.trim().startsWith('http') && (
                <button
                  type="button"
                  disabled={rFetchingUrl}
                  onClick={handleFetchRecipeUrl}
                  className="px-2.5 py-1.5 rounded-xl bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  {rFetchingUrl ? <Loader2 className="w-3 h-3 animate-spin" /> : <Link2 className="w-3 h-3" />}
                  Fetch Photo
                </button>
              )}
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {editingRId ? 'Update Recipe' : 'Save Recipe'}
              </button>
              {editingRId && (
                <button type="button" onClick={resetRecipeForm} className="p-1.5 rounded-xl bg-white/8 text-slate-300 cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </form>

          <div className="flex items-center gap-1.5">
            {(['all', 'veg', 'non-veg', 'egg', 'vegan'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setRDietFilter(d)}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold uppercase cursor-pointer ${
                  rDietFilter === d ? 'bg-amber-500/20 text-amber-300' : 'bg-white/5 text-slate-400'
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {recipes
              .filter((r) => rDietFilter === 'all' || r.diet === rDietFilter)
              .map((r) => (
                <div key={r.id} className="p-4 rounded-2xl bg-orbit-card border border-white/10 space-y-2.5">
                  <div className="flex items-start gap-3">
                    {r.imageUrl && (
                      <img loading="lazy" decoding="async" src={r.imageUrl} alt={r.name} className="w-16 h-16 rounded-xl object-cover border border-white/10 shrink-0" />
                    )}
                    <div className="flex-1 flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white">{r.name}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500/15 text-amber-300">
                            {r.diet}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 flex items-center flex-wrap gap-1.5">
                          <span>{r.mealType}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" /> {r.prepMins} min</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1"><Utensils className="w-3 h-3" /> {r.servings} servings</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => startEditRecipe(r)} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer" title="Edit Recipe">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => onSaveRecipes(recipes.filter((x) => x.id !== r.id))} className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {r.ingredients.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {r.ingredients.map((ing, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded-lg bg-orbit-bg border border-white/8 text-[11px] text-slate-300">
                          {ing.name} <span className="text-slate-500">({ing.qty})</span>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/6">
                    <button
                      type="button"
                      onClick={() => openCookMode(r)}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <Flame className="w-3.5 h-3.5" /> Start Cook Mode
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendMissingIngredientsToGrocery(r)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Package className="w-3.5 h-3.5" /> Missing → Grocery
                    </button>
                    {r.link && (
                      <a href={r.link} target="_blank" rel="noreferrer" className="px-2 py-1 rounded-lg bg-white/5 text-indigo-300 text-[11px] flex items-center gap-1">
                        <ExternalLink className="w-3 h-3" /> Link
                      </a>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </>
  );
};
