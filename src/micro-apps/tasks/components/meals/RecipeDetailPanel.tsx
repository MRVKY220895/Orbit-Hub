import React, { useState } from 'react';
import { Copy, ExternalLink, FileDown, Flame, Pencil, Trash2, X } from 'lucide-react';
import type { GroceryPantryItem, RecipeItem } from '../../types';
import { computePantryMatch, findMatchingPantryItem } from './ingredientAliases';
import { DietMark, fmtScaledQty, MealLogo, parseStepItems, totalMins } from './mealMeta';

interface RecipeDetailPanelProps {
  recipe: RecipeItem;
  groceryItems: GroceryPantryItem[];
  onClose?: () => void;
  onStartCook: (recipe: RecipeItem) => void;
  onEditAll: (recipe: RecipeItem) => void;
  onDuplicate: (recipe: RecipeItem) => void;
  onExportPdf: (recipe: RecipeItem) => void;
  onDelete: (recipe: RecipeItem) => void;
  onMissingToGrocery?: (recipe: RecipeItem) => void;
}

function renderHighlightedStep(text: string): React.ReactNode {
  // Bold critical cooking cues (whistles, minute ranges, flame cues) without HTML injection
  const cueRegex = /(\b\d+\s*(?:[-–]\s*\d+\s*)?(?:whistles?|mins?|minutes?|secs?|seconds?|hrs?|hours?)\b|\b(?:low|medium|high|simmer)(?:\s+to\s+(?:low|medium|high))?\s+(?:flame|heat)\b)/gi;
  const parts = text.split(cueRegex);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="text-amber-300 font-bold">
        {part}
      </strong>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

export const RecipeDetailPanel: React.FC<RecipeDetailPanelProps> = ({
  recipe,
  groceryItems,
  onClose,
  onStartCook,
  onEditAll,
  onDuplicate,
  onExportPdf,
  onDelete,
  onMissingToGrocery,
}) => {
  const [scale, setScale] = useState(1);
  const steps = parseStepItems(recipe);
  const match = computePantryMatch(recipe, groceryItems);

  return (
    <section
      aria-label={`Recipe details for ${recipe.name}`}
      className="rounded-2xl bg-orbit-card border border-emerald-500/35 p-4 sm:p-5 space-y-4 text-xs shadow-sm"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/8">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <DietMark diet={recipe.diet} />
            <h3 className="text-base sm:text-lg font-bold text-white leading-snug">{recipe.name}</h3>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-orbit-bg border border-white/8 text-[11px] text-slate-300">
              <MealLogo meal={recipe.mealType} className="w-3 h-3" />
              {recipe.mealType}
            </span>
          </div>
          {recipe.summary && (
            <p className="text-xs text-slate-300 leading-relaxed pt-0.5">{recipe.summary}</p>
          )}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-400 font-mono-num">
            <span>Prep {recipe.prepMins || 0}m</span>
            <span>·</span>
            <span>Cook {recipe.cookMins || 0}m</span>
            <span>·</span>
            <strong className="text-white">Total {totalMins(recipe)}m</strong>
            <span>·</span>
            <span>{Math.round(recipe.servings * scale * 10) / 10} servings</span>
            {recipe.rating ? (
              <>
                <span>·</span>
                <span className="text-amber-300">★ {recipe.rating}</span>
              </>
            ) : null}
            {recipe.cookCount ? (
              <>
                <span>·</span>
                <span>Cooked {recipe.cookCount}×</span>
              </>
            ) : null}
            {recipe.creatorHandle ? (
              <>
                <span>·</span>
                <span className="font-sans text-slate-300">Credit: {recipe.creatorHandle}</span>
              </>
            ) : null}
            <span
              className={`font-mono-num lining-nums tabular-nums font-semibold px-2 py-0.5 rounded-md border ${
                match.pct >= 80
                  ? 'text-emerald-400 bg-emerald-500/12 border-emerald-500/30'
                  : 'text-amber-300 bg-amber-500/10 border-amber-500/25'
              }`}
            >
              {match.ready}/{match.total} in stock · {match.pct}%
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onStartCook(recipe)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer transition"
          >
            <Flame className="w-3.5 h-3.5" /> Start Cook Mode
          </button>
          <button
            type="button"
            onClick={() => onEditAll(recipe)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-semibold text-xs cursor-pointer transition"
          >
            <Pencil className="w-3.5 h-3.5" /> Edit All
          </button>
          <button
            type="button"
            onClick={() => onExportPdf(recipe)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-semibold text-xs cursor-pointer transition"
            title="Export single recipe PDF"
          >
            <FileDown className="w-3.5 h-3.5" /> PDF
          </button>
          <button
            type="button"
            onClick={() => onDuplicate(recipe)}
            className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 cursor-pointer"
            title="Duplicate variation"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(recipe)}
            className="p-1.5 rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/10 text-slate-400 hover:text-rose-400 cursor-pointer"
            title="Delete recipe"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white cursor-pointer"
              title="Close details"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold uppercase tracking-wider text-[11px] text-slate-400">
              Ingredients ({recipe.ingredients.length})
            </span>
            <div className="flex items-center gap-1">
              {[0.5, 1, 2].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setScale(s)}
                  className={`px-2 py-0.5 rounded-lg text-[10.5px] font-mono-num font-semibold border cursor-pointer ${
                    scale === s
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : 'bg-orbit-bg border-white/8 text-slate-400 hover:text-white'
                  }`}
                >
                  {s}×
                </button>
              ))}
            </div>
          </div>
          {recipe.ingredients.length === 0 ? (
            <p className="text-slate-500 py-2">No ingredients added yet — click Edit All.</p>
          ) : (() => {
            const grouped = new Map<string, typeof recipe.ingredients>();
            for (const ing of recipe.ingredients) {
              const phase = ing.group?.trim() || '__default__';
              const list = grouped.get(phase) || [];
              list.push(ing);
              grouped.set(phase, list);
            }
            const showHeaders = grouped.size > 1 || !grouped.has('__default__');
            return (
              <div className="space-y-3">
                {Array.from(grouped.entries()).map(([phase, list]) => (
                  <div key={phase} className="space-y-1.5">
                    {showHeaders && (
                      <div className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-300 pt-0.5">
                        {phase === '__default__' ? 'Other Ingredients' : phase}
                      </div>
                    )}
                    {list.map((ing, idx) => {
                      const pantryHit = findMatchingPantryItem(ing.name, groceryItems);
                      const inStock = pantryHit?.stockStatus === 'in_pantry';
                      return (
                        <div
                          key={`${phase}_${ing.name}_${idx}`}
                          className="px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/6 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <strong className="text-white font-semibold">{ing.name}</strong>
                            {ing.note && (
                              <span className="ml-1 italic text-slate-400 text-[10.5px]">
                                ({ing.note})
                              </span>
                            )}
                          </div>
                          <span
                            className={`font-mono-num text-[11px] shrink-0 ${
                              inStock ? 'text-emerald-400' : 'text-amber-300'
                            }`}
                          >
                            {fmtScaledQty(ing, scale)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            );
          })()}
          {onMissingToGrocery && match.missingNames.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] text-amber-300/90">
                Missing: {match.missingNames.slice(0, 5).join(', ')}
                {match.missingNames.length > 5 ? ` +${match.missingNames.length - 5} more` : ''}
              </p>
              <button
                type="button"
                onClick={() => onMissingToGrocery(recipe)}
                className="w-full py-2 rounded-xl bg-emerald-500/14 hover:bg-emerald-500/22 border border-emerald-500/35 text-emerald-300 font-bold text-xs cursor-pointer transition"
              >
                Add {match.missingNames.length} missing to Grocery
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-bold uppercase tracking-wider text-[11px] text-slate-400">
              Cooking Instructions ({steps.length} step{steps.length === 1 ? '' : 's'})
            </span>
            {recipe.link && /^https?:\/\//i.test(recipe.link) && (
              <a
                href={recipe.link}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-indigo-300 hover:underline"
              >
                <ExternalLink className="w-3 h-3" /> Source
              </a>
            )}
          </div>
          {steps.length === 0 ? (
            <p className="text-slate-500 py-2">No cooking steps added yet — click Edit All.</p>
          ) : (
            <ol className="space-y-1.5">
              {steps.map((s, idx) => (
                <li
                  key={idx}
                  className="flex gap-2.5 p-2.5 rounded-xl bg-orbit-bg border border-white/6 leading-relaxed"
                >
                  <span className="font-mono-num font-bold text-slate-500 shrink-0">{idx + 1}.</span>
                  <span className="flex-1 text-slate-200">
                    {s.title && <strong className="text-white">{s.title}: </strong>}
                    {renderHighlightedStep(s.text)}
                  </span>
                  {s.timerMins ? (
                    <span className="font-mono-num text-[10.5px] text-amber-300 shrink-0">
                      {s.timerMins}m
                    </span>
                  ) : null}
                </li>
              ))}
            </ol>
          )}

          {recipe.servingNote && (
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-200">
              <strong className="text-emerald-300">Serving &amp; Consistency Tip:</strong> {recipe.servingNote}
            </div>
          )}

          {recipe.myTweaks && (
            <div className="p-2.5 rounded-xl bg-orbit-bg border border-white/10 text-slate-300">
              <strong className="text-white">My Tweak:</strong> {recipe.myTweaks}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
