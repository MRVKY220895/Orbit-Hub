import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CalendarDays, ChefHat, Flame, Share2, ShoppingCart, X } from 'lucide-react';
import { formatMoney, getActiveCurrency } from '../../../../core/currency';
import { orbitConfirm } from '../../../../shell/ConfirmDialog';
import type {
  GroceryPantryItem,
  MealPlanEntry,
  MealPlanTemplate,
  MealSlotKey,
  RecipeItem,
} from '../../types';
import { normalizeGroceryKey, todayIsoDate } from '../homeshop/groceryMaster';
import { computePantryMatch, consolidateWeekMissing } from './ingredientAliases';
import { addDaysIso, todayIsoKey } from './mealMeta';
import { CookModePanel } from './CookModePanel';
import { MealPlannerPanel } from './MealPlannerPanel';
import { MealSlotEditModal } from './MealSlotEditModal';
import { RecipeCookbookPdfModal } from './RecipeCookbookPdfModal';
import { RecipeDetailPanel } from './RecipeDetailPanel';
import { RecipeEditAllModal } from './RecipeEditAllModal';
import { RecipeImportModal } from './RecipeImportModal';
import { RecipeShareStudio } from './RecipeShareStudio';
import { RecipesVaultPanel } from './RecipesVaultPanel';

export interface MealsStudioProps {
  recipes: RecipeItem[];
  mealPlanEntries: MealPlanEntry[];
  mealPlanTemplates: MealPlanTemplate[];
  creatorProfileHandle?: string;
  groceryItems: GroceryPantryItem[];
  onSaveRecipes: (items: RecipeItem[]) => void;
  onSaveMealPlanEntries?: (items: MealPlanEntry[]) => void;
  onSaveMealPlanTemplates?: (items: MealPlanTemplate[]) => void;
  onSaveCreatorHandle?: (handle: string) => void;
  onSaveGrocery: (items: GroceryPantryItem[]) => void;
  onSchedulePrepReminder?: (date: string, title: string) => void;
  onNotify: (msg: string) => void;
}

type StudioTab = 'recipes' | 'planner' | 'cook' | 'share';

export const MealsStudio: React.FC<MealsStudioProps> = ({
  recipes,
  mealPlanEntries,
  mealPlanTemplates,
  creatorProfileHandle = '',
  groceryItems,
  onSaveRecipes,
  onSaveMealPlanEntries,
  onSaveMealPlanTemplates,
  onSaveCreatorHandle,
  onSaveGrocery,
  onSchedulePrepReminder,
  onNotify,
}) => {
  const [tab, setTab] = useState<StudioTab>('recipes');
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [activeRecipeId, setActiveRecipeId] = useState<string | null>(null);
  const [mobileDetailRecipe, setMobileDetailRecipe] = useState<RecipeItem | null>(null);
  const [editingRecipe, setEditingRecipe] = useState<RecipeItem | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [pdfModal, setPdfModal] = useState<{ single?: RecipeItem | null; filtered?: RecipeItem[] } | null>(null);
  const [editingSlot, setEditingSlot] = useState<{ date: string; slot: MealSlotKey; existing?: MealPlanEntry } | null>(null);
  const [diffEntries, setDiffEntries] = useState<MealPlanEntry[] | null>(null);
  const [undoDeleted, setUndoDeleted] = useState<RecipeItem | null>(null);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const activeRecipe = useMemo(
    () => recipes.find((r) => r.id === activeRecipeId && !r.deletedAt) || null,
    [recipes, activeRecipeId]
  );

  const saveRecipe = (next: RecipeItem, addPrepReminder?: boolean) => {
    const exists = recipes.some((r) => r.id === next.id);
    const updated = exists
      ? recipes.map((r) => (r.id === next.id ? next : r))
      : [next, ...recipes];
    onSaveRecipes(updated);
    setActiveRecipeId(next.id);
    if (mobileDetailRecipe?.id === next.id) setMobileDetailRecipe(next);
    if (addPrepReminder && onSchedulePrepReminder) {
      onSchedulePrepReminder(addDaysIso(todayIsoKey(), 0), `Prep for ${next.name}`);
    }
    onNotify(exists ? `Saved "${next.name}"` : `Added "${next.name}" to Vault!`);
  };

  const handleDuplicate = (r: RecipeItem) => {
    const copy: RecipeItem = {
      ...JSON.parse(JSON.stringify(r)),
      id: `rec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: `${r.name} (Copy)`,
      cookCount: 0,
      activeShareRecipeId: undefined,
      updatedAt: new Date().toISOString(),
    };
    onSaveRecipes([copy, ...recipes]);
    setActiveRecipeId(copy.id);
    onNotify(`Duplicated "${r.name}"`);
  };

  const handleDelete = async (r: RecipeItem) => {
    const ok = await orbitConfirm({
      title: 'Delete Recipe',
      message: `Delete "${r.name}" from Recipes Vault?`,
      confirmLabel: 'Delete',
      tone: 'danger',
    });
    if (!ok) return;
    const now = new Date().toISOString();
    onSaveRecipes(recipes.map((x) => (x.id === r.id ? { ...x, deletedAt: now, updatedAt: now } : x)));
    setMobileDetailRecipe(null);
    setUndoDeleted(r);
    onNotify(`Deleted "${r.name}"`);
  };

  const handleUndoDelete = () => {
    if (!undoDeleted) return;
    onSaveRecipes(
      recipes.map((x) =>
        x.id === undoDeleted.id
          ? { ...x, deletedAt: undefined, updatedAt: new Date().toISOString() }
          : x
      )
    );
    setUndoDeleted(null);
    onNotify('Recipe restored!');
  };

  const handleMissingForSingleRecipe = (r: RecipeItem) => {
    const match = computePantryMatch(r, groceryItems);
    if (match.missingNames.length === 0) {
      onNotify('All ingredients are already in your pantry!');
      return;
    }
    const existingKeys = new Map(groceryItems.map((g) => [normalizeGroceryKey(g.name), g]));
    const now = new Date().toISOString();
    const today = todayIsoDate();
    let added = 0;
    const next = [...groceryItems];
    for (const ing of r.ingredients) {
      if (!match.missingNames.includes(ing.name)) continue;
      const k = normalizeGroceryKey(ing.name);
      const hit = existingKeys.get(k);
      if (hit) {
        const idx = next.findIndex((x) => x.id === hit.id);
        if (idx >= 0) next[idx] = { ...next[idx], stockStatus: 'out_of_stock', checked: false, updatedAt: now };
      } else {
        next.unshift({
          id: `gr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          name: ing.name,
          qty: ing.qty,
          category: 'Food',
          stockStatus: 'out_of_stock',
          lastCheckedOn: today,
          checked: false,
          updatedAt: now,
        });
      }
      added++;
    }
    onSaveGrocery(next);
    onNotify(`Added ${added} missing ingredient(s) to Grocery!`);
  };

  const handlePushWeekMissingToGrocery = (entries: MealPlanEntry[]) => {
    const diff = consolidateWeekMissing(entries, recipes, groceryItems);
    if (diff.missing.length === 0) {
      onNotify('Nothing missing — your pantry covers the whole week!');
      setDiffEntries(null);
      return;
    }
    const now = new Date().toISOString();
    const today = todayIsoDate();
    const next = [...groceryItems];
    for (const line of diff.missing) {
      if (line.existingId) {
        const idx = next.findIndex((x) => x.id === line.existingId);
        if (idx >= 0) {
          next[idx] = {
            ...next[idx],
            qty: line.qty || next[idx].qty,
            qtyValue: line.qtyValue ?? next[idx].qtyValue,
            qtyUnit: line.qtyUnit ?? next[idx].qtyUnit,
            stockStatus: 'out_of_stock',
            checked: false,
            updatedAt: now,
          };
          continue;
        }
      }
      next.unshift({
        id: `gr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        name: line.name,
        qty: line.qty,
        qtyValue: line.qtyValue,
        qtyUnit: line.qtyUnit,
        category: 'Food',
        stockStatus: 'out_of_stock',
        lastCheckedOn: today,
        checked: false,
        updatedAt: now,
      });
    }
    onSaveGrocery(next);
    setDiffEntries(null);
    onNotify(`Sent ${diff.missing.length} consolidated item(s) to Grocery & /shop.html!`);
  };

  const handleLogCooked = (
    r: RecipeItem,
    payload: { rating?: number; tweaks?: string; servingsMade: number }
  ) => {
    const now = new Date().toISOString();
    const log = {
      id: `log_${Date.now().toString(36)}`,
      cookedAt: todayIsoKey(),
      rating: payload.rating,
      tweaks: payload.tweaks,
      servingsMade: payload.servingsMade,
    };
    const next: RecipeItem = {
      ...r,
      rating: payload.rating ?? r.rating,
      myTweaks: payload.tweaks ?? r.myTweaks,
      cookCount: (r.cookCount || 0) + 1,
      lastCookedAt: todayIsoKey(),
      cookLogs: [log, ...(r.cookLogs || [])].slice(0, 12),
      updatedAt: now,
    };
    onSaveRecipes(recipes.map((x) => (x.id === r.id ? next : x)));
    onNotify(`Logged "${r.name}" (Cooked ${next.cookCount}×)!`);
  };

  // Dedicated full-page sub-views on Mobile (<640px) — zero overlaid cramped modals!
  if (isMobile) {
    if (editingRecipe) {
      return (
        <RecipeEditAllModal
          recipe={editingRecipe}
          isMobilePage
          onSave={(next) => {
            saveRecipe(next);
            setEditingRecipe(null);
          }}
          onCancel={() => setEditingRecipe(null)}
          onNotify={onNotify}
        />
      );
    }
    if (importOpen) {
      return (
        <RecipeImportModal
          existingRecipes={recipes}
          isMobilePage
          onSaveRecipe={saveRecipe}
          onClose={() => setImportOpen(false)}
          onNotify={onNotify}
        />
      );
    }
    if (pdfModal) {
      return (
        <RecipeCookbookPdfModal
          recipes={recipes.filter((r) => !r.deletedAt)}
          filteredRecipes={pdfModal.filtered}
          singleRecipe={pdfModal.single}
          creatorHandle={creatorProfileHandle}
          isMobilePage
          onClose={() => setPdfModal(null)}
          onNotify={onNotify}
        />
      );
    }
    if (editingSlot) {
      return (
        <MealSlotEditModal
          date={editingSlot.date}
          slot={editingSlot.slot}
          existing={editingSlot.existing}
          recipes={recipes}
          groceryItems={groceryItems}
          isMobilePage
          onSave={(entry) => {
            const others = mealPlanEntries.filter(
              (x) => !(x.date === entry.date && x.slot === entry.slot)
            );
            onSaveMealPlanEntries?.([...others, entry]);
            setEditingSlot(null);
            onNotify('Meal slot saved!');
          }}
          onClear={() => {
            const now = new Date().toISOString();
            onSaveMealPlanEntries?.(
              mealPlanEntries.map((x) =>
                x.date === editingSlot.date && x.slot === editingSlot.slot
                  ? { ...x, deletedAt: now, updatedAt: now }
                  : x
              )
            );
            setEditingSlot(null);
            onNotify('Cleared meal slot');
          }}
          onClose={() => setEditingSlot(null)}
        />
      );
    }
    if (diffEntries) {
      const diff = consolidateWeekMissing(diffEntries, recipes, groceryItems);
      return (
        <div className="flex flex-col min-h-[70vh] rounded-2xl bg-orbit-card border border-white/8 overflow-hidden text-xs">
          <div className="px-3.5 py-3 border-b border-white/8 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setDiffEntries(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 font-semibold text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
            <span className="text-sm font-bold text-white">Pantry Diff</span>
            <span className="w-12" />
          </div>
          <div className="p-3.5 flex-1 space-y-3 overflow-y-auto">
            <div className="p-3 rounded-xl bg-orbit-bg border border-white/6 space-y-1.5">
              <div className="font-bold text-amber-300">
                Need to Buy ({diff.missing.length})
                {diff.estTotalCost > 0
                  ? ` · ~${formatMoney(diff.estTotalCost, getActiveCurrency(), { decimals: 0 })}`
                  : ''}
              </div>
              {diff.missing.length === 0 ? (
                <div className="text-slate-400">Your pantry covers the whole week!</div>
              ) : (
                diff.missing.map((m) => (
                  <div key={m.key} className="flex justify-between gap-2 text-slate-200">
                    <span>• {m.name}</span>
                    <span className="font-mono-num text-slate-400">{m.qty}</span>
                  </div>
                ))
              )}
            </div>
            <div className="p-3 rounded-xl bg-orbit-bg border border-white/6 space-y-1">
              <div className="font-bold text-emerald-400">
                Skipped — In Pantry ({diff.inPantry.length})
              </div>
              <div className="text-slate-400">{diff.inPantry.join(' · ') || 'None'}</div>
            </div>
          </div>
          <div className="p-3 border-t border-white/8">
            <button
              type="button"
              onClick={() => handlePushWeekMissingToGrocery(diffEntries)}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold cursor-pointer"
            >
              <ShoppingCart className="w-3.5 h-3.5" /> Push to Grocery &amp; /shop.html
            </button>
          </div>
        </div>
      );
    }
    if (mobileDetailRecipe) {
      return (
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => setMobileDetailRecipe(null)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orbit-card border border-white/8 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Recipes
          </button>
          <RecipeDetailPanel
            recipe={mobileDetailRecipe}
            groceryItems={groceryItems}
            onStartCook={(r) => {
              setActiveRecipeId(r.id);
              setMobileDetailRecipe(null);
              setTab('cook');
            }}
            onEditAll={(r) => setEditingRecipe(r)}
            onDuplicate={handleDuplicate}
            onExportPdf={(r) => setPdfModal({ single: r })}
            onDelete={handleDelete}
            onMissingToGrocery={handleMissingForSingleRecipe}
          />
        </div>
      );
    }
  }

  return (
    <div className="space-y-3.5">
      {/* Single 1-row sticky pill bar (no double bottom dock on mobile!) */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-orbit-card border border-white/8 shrink-0">
          {(
            [
              ['recipes', 'Recipes', ChefHat],
              ['planner', 'Planner', CalendarDays],
              ['cook', 'Cook', Flame],
              ['share', 'Share', Share2],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition ${
                tab === id
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {undoDeleted && (
          <button
            type="button"
            onClick={handleUndoDelete}
            className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-bold shrink-0 cursor-pointer"
          >
            Undo delete &ldquo;{undoDeleted.name}&rdquo;
          </button>
        )}
      </div>

      {tab === 'recipes' && (
        <RecipesVaultPanel
          recipes={recipes}
          groceryItems={groceryItems}
          isMobile={isMobile}
          onOpenImport={() => setImportOpen(true)}
          onOpenPdfAll={(filtered) => setPdfModal({ filtered })}
          onOpenDetailMobile={(r) => setMobileDetailRecipe(r)}
          onStartCook={(r) => {
            setActiveRecipeId(r.id);
            setTab('cook');
          }}
          onEditAll={(r) => setEditingRecipe(r)}
          onDuplicate={handleDuplicate}
          onExportPdfSingle={(r) => setPdfModal({ single: r })}
          onDelete={handleDelete}
          onMissingToGrocery={handleMissingForSingleRecipe}
        />
      )}

      {tab === 'planner' && (
        <MealPlannerPanel
          recipes={recipes}
          mealPlanEntries={mealPlanEntries}
          mealPlanTemplates={mealPlanTemplates}
          groceryItems={groceryItems}
          isMobile={isMobile}
          onSaveEntries={(next) => onSaveMealPlanEntries?.(next)}
          onSaveTemplates={(next) => onSaveMealPlanTemplates?.(next)}
          onEditSlot={(date, slot, existing) => setEditingSlot({ date, slot, existing })}
          onOpenDiff={(entries) => setDiffEntries(entries)}
          onSchedulePrepReminder={(date, title) => {
            onSchedulePrepReminder?.(date, title);
            onNotify(`Added prep reminder for ${date}`);
          }}
          onNotify={onNotify}
        />
      )}

      {tab === 'cook' && (
        <CookModePanel
          recipes={recipes}
          activeRecipe={activeRecipe}
          isMobile={isMobile}
          onSelectRecipe={(r) => setActiveRecipeId(r.id)}
          onLogCooked={handleLogCooked}
          onJumpToShare={(r) => {
            setActiveRecipeId(r.id);
            setTab('share');
          }}
          onNotify={onNotify}
        />
      )}

      {tab === 'share' && (
        <RecipeShareStudio
          recipes={recipes}
          activeRecipe={activeRecipe}
          creatorProfileHandle={creatorProfileHandle}
          isMobile={isMobile}
          onSelectRecipe={(r) => setActiveRecipeId(r.id)}
          onSaveCreatorHandle={(h) => onSaveCreatorHandle?.(h)}
          onUpdateRecipeShareId={(recipeId, shortId) =>
            onSaveRecipes(
              recipes.map((r) =>
                r.id === recipeId ? { ...r, activeShareRecipeId: shortId } : r
              )
            )
          }
          onExportPdf={(r) => setPdfModal({ single: r })}
          onNotify={onNotify}
        />
      )}

      {/* Desktop Modals */}
      {!isMobile && editingRecipe && (
        <RecipeEditAllModal
          recipe={editingRecipe}
          onSave={(next) => {
            saveRecipe(next);
            setEditingRecipe(null);
          }}
          onCancel={() => setEditingRecipe(null)}
          onNotify={onNotify}
        />
      )}

      {!isMobile && importOpen && (
        <RecipeImportModal
          existingRecipes={recipes}
          onSaveRecipe={saveRecipe}
          onClose={() => setImportOpen(false)}
          onNotify={onNotify}
        />
      )}

      {!isMobile && pdfModal && (
        <RecipeCookbookPdfModal
          recipes={recipes.filter((r) => !r.deletedAt)}
          filteredRecipes={pdfModal.filtered}
          singleRecipe={pdfModal.single}
          creatorHandle={creatorProfileHandle}
          onClose={() => setPdfModal(null)}
          onNotify={onNotify}
        />
      )}

      {!isMobile && editingSlot && (
        <MealSlotEditModal
          date={editingSlot.date}
          slot={editingSlot.slot}
          existing={editingSlot.existing}
          recipes={recipes}
          groceryItems={groceryItems}
          onSave={(entry) => {
            const others = mealPlanEntries.filter(
              (x) => !(x.date === entry.date && x.slot === entry.slot)
            );
            onSaveMealPlanEntries?.([...others, entry]);
            setEditingSlot(null);
            onNotify('Meal slot saved!');
          }}
          onClear={() => {
            const now = new Date().toISOString();
            onSaveMealPlanEntries?.(
              mealPlanEntries.map((x) =>
                x.date === editingSlot.date && x.slot === editingSlot.slot
                  ? { ...x, deletedAt: now, updatedAt: now }
                  : x
              )
            );
            setEditingSlot(null);
            onNotify('Cleared meal slot');
          }}
          onClose={() => setEditingSlot(null)}
        />
      )}

      {!isMobile && diffEntries && (() => {
        const diff = consolidateWeekMissing(diffEntries, recipes, groceryItems);
        return (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 orbit-sheet-fade">
            <div className="w-full sm:max-w-lg max-h-[85dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-orbit-card border border-white/10 shadow-2xl overflow-hidden pb-safe text-xs orbit-enter-soft">
              <div className="sm:hidden flex justify-center pt-2 pb-1">
                <div className="w-9 h-1 rounded-full bg-white/20" aria-hidden="true" />
              </div>
              <div className="px-5 py-3.5 border-b border-white/8 flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">
                  Consolidated Pantry Diff ({diff.missing.length} missing)
                </h3>
                <button
                  type="button"
                  onClick={() => setDiffEntries(null)}
                  aria-label="Close pantry diff"
                  className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center bg-white/5 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 overflow-y-auto space-y-3 flex-1">
                <div className="p-3 rounded-xl bg-orbit-bg border border-white/6 space-y-1.5">
                  <div className="font-bold text-amber-300">
                    Need to Buy ({diff.missing.length})
                    {diff.estTotalCost > 0
                      ? ` · ~${formatMoney(diff.estTotalCost, getActiveCurrency(), { decimals: 0 })}`
                      : ''}
                  </div>
                  {diff.missing.length === 0 ? (
                    <div className="text-slate-400">Your pantry covers the whole week!</div>
                  ) : (
                    diff.missing.map((m) => (
                      <div key={m.key} className="flex justify-between gap-2 text-slate-200">
                        <span className="truncate">
                          • {m.name}{' '}
                          <span className="text-slate-500 text-[10px]">
                            ({m.fromRecipes.join(', ')})
                          </span>
                        </span>
                        <span className="font-mono-num text-slate-300 shrink-0">{m.qty}</span>
                      </div>
                    ))
                  )}
                </div>
                <div className="p-3 rounded-xl bg-orbit-bg border border-white/6 space-y-1">
                  <div className="font-bold text-emerald-400">
                    Skipped — Already In Pantry ({diff.inPantry.length})
                  </div>
                  <div className="text-slate-400">{diff.inPantry.join(' · ') || 'None'}</div>
                </div>
              </div>
              <div className="px-5 py-3 border-t border-white/8 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDiffEntries(null)}
                  className="px-4 py-2 rounded-xl bg-white/5 text-slate-300 font-semibold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => handlePushWeekMissingToGrocery(diffEntries)}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer"
                >
                  <ShoppingCart className="w-3.5 h-3.5" /> Push to Grocery &amp; /shop.html
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
