import React, { useMemo, useState } from 'react';
import { History, Plus, Search, SlidersHorizontal, Star, Utensils } from 'lucide-react';
import type { ReusableFoodEntry } from '../../caltrackEngine';
import type { MealSlotDiet } from '../../types';

interface CalTrackReusePickerProps {
  library: ReusableFoodEntry[];
  plannerRecipes: Array<{ id: string; name: string; meal: MealSlotDiet; estKcal: number; estProtein: number }>;
  defaultSlot: MealSlotDiet;
  /** Loads chosen item into the composer so the user can amend quantity or re-check with AI */
  onPickToScale: (entry: ReusableFoodEntry) => void;
  /** 1-tap instant re-log at lastQty */
  onQuickLog: (entry: ReusableFoodEntry) => void;
}

type ReuseFilter = 'all' | 'history' | 'favorite' | 'recipes' | 'preset';

export const CalTrackReusePicker: React.FC<CalTrackReusePickerProps> = ({
  library,
  plannerRecipes,
  defaultSlot,
  onPickToScale,
  onQuickLog,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ReuseFilter>('all');

  const q = query.trim().toLowerCase();

  const filteredItems = useMemo(() => {
    return library.filter((item) => {
      if (filter === 'recipes') return false;
      if (filter !== 'all' && item.origin !== filter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.ingredientsText || '').toLowerCase().includes(q)
      );
    });
  }, [library, filter, q]);

  const filteredRecipes = useMemo(() => {
    if (filter !== 'all' && filter !== 'recipes') return [];
    return plannerRecipes.filter((r) => !q || r.name.toLowerCase().includes(q));
  }, [plannerRecipes, filter, q]);

  const historyCount = library.filter((x) => x.origin === 'history').length;

  const chips: Array<{ id: ReuseFilter; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'history', label: `History (${historyCount})` },
    { id: 'favorite', label: 'Favorites' },
    { id: 'recipes', label: 'Recipes' },
    { id: 'preset', label: 'Presets' },
  ];

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search past meals (e.g., Idli, Chicken, Oats)..."
          aria-label="Search reusable meals"
          className="w-full pl-8 pr-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white placeholder:text-slate-500"
        />
      </div>

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {chips.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setFilter(c.id)}
            className={`orbit-tap shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-semibold border cursor-pointer ${
              filter === c.id
                ? 'bg-emerald-500/18 border-emerald-500/40 text-emerald-300'
                : 'bg-orbit-bg border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <p className="text-[10.5px] text-slate-400 px-0.5">
        Tap a meal to <strong>reuse &amp; scale quantity</strong> (macros auto-multiply), or press <strong>+</strong> to log instantly.
      </p>

      {/* Life Desk Meal Planner Recipes */}
      {filteredRecipes.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-300 px-1 inline-flex items-center gap-1">
            <Utensils className="w-3 h-3" /> Life Desk · Meal Planner
          </div>
          <div className="divide-y divide-white/8 rounded-2xl bg-orbit-bg border border-indigo-500/25 px-3">
            {filteredRecipes.map((r) => {
              const entry: ReusableFoodEntry = {
                id: `rec_${r.id}`,
                name: r.name,
                meal: r.meal || defaultSlot,
                unitLabel: 'serving',
                kcal: r.estKcal,
                proteinG: r.estProtein,
                carbsG: Math.round((r.estKcal * 0.45) / 4),
                fatG: Math.round((r.estKcal * 0.28) / 9),
                fiberG: 5,
                origin: 'favorite',
                timesLogged: 0,
                lastQty: 1,
              };
              return (
                <div key={r.id} className="py-2.5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onPickToScale(entry)}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div className="font-semibold text-white truncate">{r.name}</div>
                    <div className="text-[10.5px] font-mono-num text-slate-400">
                      ~{r.estKcal} kcal · ~{r.estProtein}g P · {r.meal}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickLog(entry)}
                    aria-label={`Quick log ${r.name}`}
                    className="orbit-tap w-8 h-8 rounded-full bg-indigo-500/18 text-indigo-300 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* History / Favorites / Presets */}
      <div className="divide-y divide-white/8 rounded-2xl bg-orbit-bg border border-white/10 px-3">
        {filteredItems.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500">
            No matching meals found. Switch to <strong>AI &amp; Smart</strong> to log &amp; save it once!
          </div>
        ) : (
          filteredItems.map((entry) => (
            <div key={entry.id} className="py-2.5 flex items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => onPickToScale(entry)}
                className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
              >
                {entry.photoDataUrl ? (
                  <img
                    src={entry.photoDataUrl}
                    alt={entry.name}
                    loading="lazy"
                    decoding="async"
                    className="w-9 h-9 rounded-xl object-cover shrink-0 border border-white/10"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-orbit-card border border-white/10 shrink-0 flex items-center justify-center text-emerald-400">
                    {entry.origin === 'history' ? (
                      <History className="w-4 h-4 text-cyan-400" />
                    ) : entry.origin === 'favorite' ? (
                      <Star className="w-4 h-4 text-amber-400" />
                    ) : (
                      <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-white truncate">{entry.name}</span>
                    {entry.timesLogged > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 font-mono-num text-[9px] font-bold shrink-0">
                        {entry.timesLogged}×
                      </span>
                    )}
                  </div>
                  <div className="text-[10.5px] font-mono-num text-slate-400 truncate">
                    {entry.kcal} kcal · {entry.proteinG}P · {entry.carbsG}C · {entry.fatG}F
                    {entry.unitLabel ? ` / ${entry.unitLabel}` : ''}
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onPickToScale(entry)}
                  title="Reuse & adjust quantity"
                  aria-label={`Reuse and scale ${entry.name}`}
                  className="orbit-tap px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-[10px] font-semibold text-slate-300 hover:border-emerald-500/40 cursor-pointer"
                >
                  Scale
                </button>
                <button
                  type="button"
                  onClick={() => onQuickLog(entry)}
                  title="1-tap re-log"
                  aria-label={`Quick add ${entry.name}`}
                  className="orbit-tap w-8 h-8 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
