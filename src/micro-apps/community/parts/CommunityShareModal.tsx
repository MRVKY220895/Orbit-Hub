import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { loadMicroAppData } from '../../../core/db';
import { TASKS_APP_ID } from '../../tasks/store';
import type { RecipeItem, TasksDatabase, WatchlistItem } from '../../tasks/types';
import { getItemQuotes } from '../../tasks/components/media/MediaQuotesReview';
import { TRAVEL_APP_ID } from '../../travel/store';
import type { TravelDatabase, TravelTrip } from '../../travel/types';
import type {
  CommunityShareKind,
  CommunityShareMealPayload,
  CommunityShareMediaPayload,
  CommunityShareTemplatePayload,
  CommunityShareTripPayload,
} from './communityMeta';

export type ShareComposerMode = CommunityShareKind | 'game';

interface CommunityShareModalProps {
  open: boolean;
  initialMode: ShareComposerMode;
  profileId: string;
  onClose: () => void;
  onSubmitShare: (payload: {
    kind: CommunityShareKind;
    title: string;
    body: string;
    mealPayload?: CommunityShareMealPayload;
    mediaPayload?: CommunityShareMediaPayload;
    tripPayload?: CommunityShareTripPayload;
    templatePayload?: CommunityShareTemplatePayload;
  }) => Promise<void>;
  onSubmitGame: (title: string, category: string) => Promise<void>;
}

export const CommunityShareModal: React.FC<CommunityShareModalProps> = ({
  open,
  initialMode,
  profileId,
  onClose,
  onSubmitShare,
  onSubmitGame,
}) => {
  const [mode, setMode] = useState<ShareComposerMode>(initialMode);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [gameCategory, setGameCategory] = useState('Puzzle');
  const [selectedId, setSelectedId] = useState('');
  const [recipes, setRecipes] = useState<RecipeItem[]>([]);
  const [media, setMedia] = useState<WatchlistItem[]>([]);
  const [trips, setTrips] = useState<TravelTrip[]>([]);
  const [masterItems, setMasterItems] = useState<Array<{ name: string; quantity: string; category: string }>>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setSelectedId('');
    setTitle('');
    setBody('');
    loadMicroAppData<TasksDatabase>(profileId, TASKS_APP_ID)
      .then((db) => {
        setRecipes((db?.recipes || []).filter((r) => !r.deletedAt));
        setMedia(db?.watchlist || []);
        setMasterItems(
          (db?.groceryMasterItems || []).map((g) => ({
            name: g.name,
            quantity: g.qty || '',
            category: g.category || 'Food',
          }))
        );
      })
      .catch(() => {});
    loadMicroAppData<TravelDatabase>(profileId, TRAVEL_APP_ID)
      .then((db) => setTrips(db?.trips || []))
      .catch(() => {});
  }, [open, initialMode, profileId]);

  if (!open) return null;

  const handleSelectExisting = (id: string) => {
    setSelectedId(id);
    if (mode === 'meal') {
      const r = recipes.find((x) => x.id === id);
      if (r) {
        setTitle(r.name);
        setBody(r.summary || r.myTweaks || '');
      }
    } else if (mode === 'media') {
      const m = media.find((x) => x.id === id);
      if (m) {
        setTitle(m.title);
        setBody(m.review || '');
      }
    } else if (mode === 'trip') {
      const t = trips.find((x) => x.id === id);
      if (t) {
        setTitle(t.title);
        setBody(t.notes || `${t.numDays}-day route for ${t.destination}`);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    setBusy(true);
    try {
      if (mode === 'game') {
        await onSubmitGame(cleanTitle, gameCategory);
      } else if (mode === 'meal') {
        const r = recipes.find((x) => x.id === selectedId);
        const mealPayload: CommunityShareMealPayload | undefined = r
          ? {
              name: r.name,
              mealType: r.mealType,
              diet: r.diet,
              prepMins: r.prepMins,
              cookMins: r.cookMins,
              servings: r.servings,
              summary: r.summary,
              servingNote: r.servingNote,
              ingredients: (r.ingredients || []).map((i) => ({
                name: i.name,
                qty: i.qty,
                unit: i.qtyUnit,
                group: i.group,
                note: i.note,
              })),
              stepItems: (r.stepItems || []).map((s) => ({
                title: s.title,
                text: s.text,
                timerMins: s.timerMins,
              })),
            }
          : undefined;
        await onSubmitShare({ kind: 'meal', title: cleanTitle, body: body.trim(), mealPayload });
      } else if (mode === 'media') {
        const m = media.find((x) => x.id === selectedId);
        const mediaPayload: CommunityShareMediaPayload | undefined = m
          ? {
              title: m.title,
              kind: m.kind,
              author: m.author,
              format: m.format,
              pages: m.pages,
              hours: m.hours,
              rating: m.rating,
              posterUrl: m.posterUrl,
              quote: getItemQuotes(m)[0],
              review: m.review,
            }
          : undefined;
        await onSubmitShare({ kind: 'media', title: cleanTitle, body: body.trim(), mediaPayload });
      } else if (mode === 'trip') {
        const t = trips.find((x) => x.id === selectedId);
        const tripPayload: CommunityShareTripPayload | undefined = t
          ? {
              title: t.title,
              destination: t.destination,
              numDays: t.numDays,
              budgetPerPerson:
                t.budgetTarget && t.travelers ? `₹${Math.round(t.budgetTarget / t.travelers).toLocaleString()} / person` : undefined,
              stops: (t.stops || []).map((s) => s.placeName).slice(0, 12),
            }
          : undefined;
        await onSubmitShare({ kind: 'trip', title: cleanTitle, body: body.trim(), tripPayload });
      } else if (mode === 'template') {
        const groupCounts = new Map<string, number>();
        for (const it of masterItems) {
          groupCounts.set(it.category || 'Food', (groupCounts.get(it.category || 'Food') || 0) + 1);
        }
        const templatePayload: CommunityShareTemplatePayload = {
          name: cleanTitle,
          itemCount: masterItems.length,
          groups: Array.from(groupCounts.entries()).map(([name, count]) => ({ name, count })),
          items: masterItems.slice(0, 120).map((it) => ({
            name: it.name,
            qty: it.quantity,
            category: it.category,
          })),
        };
        await onSubmitShare({
          kind: 'template',
          title: cleanTitle,
          body: body.trim(),
          templatePayload,
        });
      } else {
        await onSubmitShare({ kind: 'tip', title: cleanTitle, body: body.trim() });
      }
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-label="Share with community"
        className="w-full sm:max-w-md max-h-[90dvh] overflow-y-auto bg-orbit-card border border-white/12 rounded-t-2xl sm:rounded-2xl p-5 space-y-3.5 text-xs shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">
            {mode === 'game' ? 'Suggest Arcade Game' : 'Share with Community'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-slate-400">Category</span>
          <select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value as ShareComposerMode);
              setSelectedId('');
            }}
            className="media-select w-full px-3 py-2 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white"
          >
            <option value="meal">Recipe (from Meals Vault)</option>
            <option value="media">Book or Movie review</option>
            <option value="trip">Trip route</option>
            <option value="template">Grocery master sheet ({masterItems.length} items)</option>
            <option value="tip">Tip or workflow</option>
            <option value="game">Suggest new Arcade game</option>
          </select>
        </label>

        {mode === 'meal' && recipes.length > 0 && (
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-slate-400">Pick from your Recipes Vault</span>
            <select
              value={selectedId}
              onChange={(e) => handleSelectExisting(e.target.value)}
              className="media-select w-full px-3 py-2 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white"
            >
              <option value="">Choose a recipe (optional)...</option>
              {recipes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {mode === 'media' && media.length > 0 && (
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-slate-400">Pick from your Cupboard</span>
            <select
              value={selectedId}
              onChange={(e) => handleSelectExisting(e.target.value)}
              className="media-select w-full px-3 py-2 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white"
            >
              <option value="">Choose a book or movie (optional)...</option>
              {media.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          </label>
        )}

        {mode === 'trip' && trips.length > 0 && (
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-slate-400">Pick from Travel Planner</span>
            <select
              value={selectedId}
              onChange={(e) => handleSelectExisting(e.target.value)}
              className="media-select w-full px-3 py-2 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white"
            >
              <option value="">Choose a trip (optional)...</option>
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-slate-400">Title</span>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={mode === 'game' ? 'e.g. Daily Wordle, Classic Sudoku' : 'Clear, scannable title'}
            className="w-full px-3 py-2 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white"
          />
        </label>

        {mode === 'game' ? (
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-slate-400">Game Type</span>
            <select
              value={gameCategory}
              onChange={(e) => setGameCategory(e.target.value)}
              className="media-select w-full px-3 py-2 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white"
            >
              <option value="Puzzle">Puzzle</option>
              <option value="Arcade">Arcade</option>
              <option value="Strategy">Strategy</option>
              <option value="Word">Word Game</option>
            </select>
          </label>
        ) : (
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-slate-400">Summary / Note</span>
            <textarea
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Why others will find this useful..."
              className="w-full px-3 py-2 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white resize-y"
            />
          </label>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-white/8">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs cursor-pointer"
          >
            {busy ? 'Publishing...' : 'Publish'}
          </button>
        </div>
      </form>
    </div>
  );
};
