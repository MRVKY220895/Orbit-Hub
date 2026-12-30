import React, { useMemo, useState } from 'react';
import { ArrowLeft, Minus, Plus, Search, Trash2, X } from 'lucide-react';
import type { GroceryPantryItem, MealPlanEntry, MealSlotKey, RecipeItem } from '../../types';
import { computePantryMatch } from './ingredientAliases';
import { DietMark, MealLogo, shortDayLabel, SLOT_LABEL, totalMins } from './mealMeta';

interface MealSlotEditModalProps {
  date: string;
  slot: MealSlotKey;
  existing?: MealPlanEntry;
  recipes: RecipeItem[];
  groceryItems: GroceryPantryItem[];
  isMobilePage?: boolean;
  onSave: (entry: MealPlanEntry) => void;
  onClear: () => void;
  onClose: () => void;
}

export const MealSlotEditModal: React.FC<MealSlotEditModalProps> = ({
  date,
  slot,
  existing,
  recipes,
  groceryItems,
  isMobilePage = false,
  onSave,
  onClear,
  onClose,
}) => {
  const activeRecipes = useMemo(() => recipes.filter((r) => !r.deletedAt), [recipes]);
  const [kind, setKind] = useState<MealPlanEntry['kind']>(existing?.kind || 'recipe');
  const [recipeId, setRecipeId] = useState(existing?.recipeId || activeRecipes[0]?.id || '');
  const [servings, setServings] = useState(
    existing?.servings ||
      activeRecipes.find((r) => r.id === existing?.recipeId)?.servings ||
      activeRecipes[0]?.servings ||
      2
  );
  const [note, setNote] = useState(existing?.note || '');
  const [search, setSearch] = useState('');
  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'vegan' | 'egg' | 'non-veg' | 'ready'>('all');

  const dayMeta = shortDayLabel(date);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeRecipes
      .map((r) => ({ r, match: computePantryMatch(r, groceryItems) }))
      .filter(({ r, match }) => {
        if (dietFilter === 'ready' && !match.allReady) return false;
        if (dietFilter !== 'all' && dietFilter !== 'ready' && r.diet !== dietFilter) return false;
        if (q) {
          const hay = `${r.name} ${r.cuisine || ''} ${r.mealType} ${r.creatorHandle || ''} ${r.ingredients
            .map((i) => i.name)
            .join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (b.match.total > 0 ? b.match.ready / b.match.total : 0) - (a.match.total > 0 ? a.match.ready / a.match.total : 0));
  }, [activeRecipes, groceryItems, search, dietFilter]);

  const handleSave = () => {
    const now = new Date().toISOString();
    onSave({
      id: existing?.id || `mp_${date}_${slot}`,
      date,
      slot,
      kind,
      recipeId: kind === 'recipe' || kind === 'leftover' ? recipeId || undefined : undefined,
      servings: kind === 'recipe' || kind === 'leftover' ? Math.max(1, servings) : undefined,
      note: note.trim() || undefined,
      cooked: existing?.cooked || false,
      updatedAt: now,
    });
  };

  const body = (
    <div className="space-y-3.5 text-xs">
      <div className="grid grid-cols-4 gap-1.5 font-semibold">
        {(
          [
            ['recipe', 'Recipe'],
            ['leftover', 'Leftover'],
            ['eat_out', 'Eat Out'],
            ['note', 'Note'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            className={`py-2 rounded-xl border cursor-pointer transition text-[11px] ${
              kind === k
                ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-300'
                : 'bg-orbit-bg border-white/8 text-slate-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {(kind === 'recipe' || kind === 'leftover') && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search recipe, ingredient, cuisine..."
                className="w-full pl-8 pr-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-white placeholder:text-slate-500"
              />
            </div>
            <select
              aria-label="Filter recipe diet"
              value={dietFilter}
              onChange={(e) => setDietFilter(e.target.value as typeof dietFilter)}
              className="px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-slate-200 shrink-0"
            >
              <option value="all">Diet: All</option>
              <option value="veg">Veg</option>
              <option value="vegan">Vegan</option>
              <option value="egg">Egg</option>
              <option value="non-veg">Non-Veg</option>
              <option value="ready">Ready</option>
            </select>
          </div>

          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {filtered.length === 0 ? (
              <div className="p-4 text-center text-slate-500 rounded-xl border border-dashed border-white/10">
                No matching recipes found.
              </div>
            ) : (
              filtered.map(({ r, match }) => {
                const selected = recipeId === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setRecipeId(r.id);
                      if (!existing?.servings) setServings(r.servings || 2);
                    }}
                    className={`w-full text-left p-2.5 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition ${
                      selected
                        ? 'border-emerald-500/50 bg-emerald-500/10'
                        : 'border-white/6 bg-orbit-bg hover:border-white/15'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <DietMark diet={r.diet} />
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">{r.name}</div>
                        <div className="inline-flex items-center gap-1 text-[10.5px] text-slate-400">
                          <MealLogo meal={r.mealType} className="w-3 h-3" />
                          <span>{totalMins(r)}m · {r.servings}s</span>
                        </div>
                      </div>
                    </div>
                    <span
                      className={`font-mono-num text-[11px] font-semibold shrink-0 ${
                        match.allReady ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {match.ready}/{match.total}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="font-semibold text-slate-300">Servings (scales Grocery)</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setServings((s) => Math.max(1, s - 1))}
                className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-7 text-center font-mono-num font-bold text-sm text-white">
                {servings}
              </span>
              <button
                type="button"
                onClick={() => setServings((s) => Math.min(20, s + 1))}
                className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      <label className="block space-y-1">
        <span className="text-[11px] font-semibold text-slate-400">
          {kind === 'eat_out' || kind === 'note' ? 'Label / Details' : 'Note (optional)'}
        </span>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={
            kind === 'eat_out'
              ? 'e.g. Team dinner out'
              : kind === 'note'
              ? 'e.g. Dosa batter ready'
              : 'e.g. Serve with raita'
          }
          className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-white"
        />
      </label>
    </div>
  );

  const title = `${dayMeta.day} ${dayMeta.dateNum} ${dayMeta.monthShort} · ${SLOT_LABEL[slot]}`;

  if (isMobilePage) {
    return (
      <div className="flex flex-col min-h-[70vh] rounded-2xl bg-orbit-card border border-white/8 overflow-hidden">
        <div className="px-3.5 py-3 border-b border-white/8 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </button>
          <span className="text-xs font-bold text-white truncate">{title}</span>
          <span className="w-10" />
        </div>
        <div className="p-3.5 flex-1 overflow-y-auto">{body}</div>
        <div className="p-3 border-t border-white/8 bg-orbit-card flex items-center gap-2">
          {existing && (
            <button
              type="button"
              onClick={onClear}
              className="p-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-300 cursor-pointer"
              title="Clear meal slot"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
          >
            Save Meal
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 orbit-sheet-fade">
      <div className="w-full sm:max-w-lg max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-orbit-card border border-white/10 shadow-2xl overflow-hidden pb-safe orbit-enter-soft">
        <div className="sm:hidden flex justify-center pt-2 pb-1">
          <div className="w-9 h-1 rounded-full bg-white/20" aria-hidden="true" />
        </div>
        <div className="px-5 py-3.5 border-b border-white/8 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">{title}</h3>
            <p className="text-[11px] text-slate-400">
              Search &amp; swap recipe, scale servings, or switch to Leftover / Eat Out
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close meal slot editor"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center bg-white/5 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{body}</div>
        <div className="px-5 py-3 border-t border-white/8 flex items-center justify-between gap-2">
          <div>
            {existing && (
              <button
                type="button"
                onClick={onClear}
                className="px-3 py-2 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-300 text-xs font-semibold cursor-pointer"
              >
                Clear Slot
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/5 text-xs font-semibold text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              Save Meal
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
