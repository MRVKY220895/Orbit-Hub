import { loadMicroAppData, saveMicroAppData } from '../../../core/db';
import { createEmptyTasksDB, TASKS_APP_ID } from '../../tasks/store';
import type { GroceryCategory, GroceryPantryItem, RecipeItem, TasksDatabase, WatchlistItem } from '../../tasks/types';
import { createEmptyTravelDB, TRAVEL_APP_ID } from '../../travel/store';
import type { TravelDatabase, TravelTrip } from '../../travel/types';
import type { CommunityShare } from './communityMeta';

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export async function cloneCommunityShareToProfile(
  profileId: string,
  share: CommunityShare
): Promise<{ destination: string; message: string }> {
  const now = new Date().toISOString();

  if (share.kind === 'tip') {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(`${share.title}\n\n${share.body}`).catch(() => {});
    }
    return { destination: 'Clipboard', message: 'Tip copied to clipboard' };
  }

  if (share.kind === 'meal' && share.mealPayload) {
    const db = (await loadMicroAppData<TasksDatabase>(profileId, TASKS_APP_ID)) || createEmptyTasksDB();
    const m = share.mealPayload;
    const stepItems = (m.stepItems || []).map((s) => ({
      title: s.title,
      text: s.text,
      timerMins: s.timerMins,
    }));
    const recipe: RecipeItem = {
      id: uid('rcp'),
      name: m.name || share.title,
      mealType: m.mealType || 'Lunch',
      diet: m.diet || 'veg',
      prepMins: m.prepMins || 15,
      cookMins: m.cookMins || 20,
      servings: m.servings || 4,
      summary: m.summary || share.body || undefined,
      servingNote: m.servingNote || undefined,
      ingredients: (m.ingredients || []).map((ing) => ({
        name: ing.name,
        qty: ing.qty || 'to taste',
        group: ing.group,
        note: ing.note,
      })),
      steps: stepItems.map((s) => (s.title ? `${s.title}: ${s.text}` : s.text)).join('\n'),
      stepItems,
      updatedAt: now,
    };
    await saveMicroAppData(profileId, TASKS_APP_ID, {
      ...db,
      recipes: [recipe, ...(db.recipes || [])],
      updatedAt: now,
    });
    return { destination: 'Recipes Vault', message: `Saved "${recipe.name}" to Recipes Vault` };
  }

  if (share.kind === 'media' && share.mediaPayload) {
    const db = (await loadMicroAppData<TasksDatabase>(profileId, TASKS_APP_ID)) || createEmptyTasksDB();
    const md = share.mediaPayload;
    const isBook = md.kind === 'book';
    const item: WatchlistItem = {
      id: uid('med'),
      title: md.title || share.title,
      kind: md.kind || 'book',
      author: md.author,
      format: (md.format as WatchlistItem['format']) || (isBook ? 'Paperback' : 'Digital'),
      platform: isBook ? 'Physical' : 'Netflix',
      status: 'want',
      pages: md.pages,
      hours: md.hours,
      posterUrl: md.posterUrl,
      quote: md.quote,
      quotes: md.quote ? [md.quote] : undefined,
      recommendedBy: share.authorName,
      updatedAt: now,
    };
    await saveMicroAppData(profileId, TASKS_APP_ID, {
      ...db,
      watchlist: [item, ...(db.watchlist || [])],
      updatedAt: now,
    });
    return { destination: 'Cupboard', message: `Added "${item.title}" to your Cupboard` };
  }

  if (share.kind === 'template' && share.templatePayload) {
    const db = (await loadMicroAppData<TasksDatabase>(profileId, TASKS_APP_ID)) || createEmptyTasksDB();
    const existingNames = new Set((db.groceryMasterItems || []).map((i: GroceryPantryItem) => i.name.toLowerCase()));
    const toAdd: GroceryPantryItem[] = (share.templatePayload.items || [])
      .filter((it) => it.name && !existingNames.has(it.name.toLowerCase()))
      .map((it) => ({
        id: uid('grm'),
        name: it.name,
        category: (it.category as GroceryCategory) || 'Food',
        qty: it.qty || '',
        stockStatus: 'need_to_check',
        checked: false,
        updatedAt: now,
      }));
    await saveMicroAppData(profileId, TASKS_APP_ID, {
      ...db,
      groceryMasterItems: [...(db.groceryMasterItems || []), ...toAdd],
      updatedAt: now,
    });
    return {
      destination: 'Home & Shop',
      message: `Added ${toAdd.length} template items to Master Sheet`,
    };
  }

  if (share.kind === 'trip' && share.tripPayload) {
    const tdb = (await loadMicroAppData<TravelDatabase>(profileId, TRAVEL_APP_ID)) || createEmptyTravelDB();
    const tp = share.tripPayload;
    const today = now.slice(0, 10);
    const numDays = Math.max(1, tp.numDays || 2);
    const trip: TravelTrip = {
      id: uid('trip'),
      title: tp.title || share.title,
      destination: tp.destination || share.title,
      startDate: today,
      endDate: today,
      numDays,
      travelers: 2,
      budgetTarget: 0,
      status: 'planning',
      stops: (tp.stops || []).map((st, idx) => ({
        id: uid('stp'),
        dayNumber: Math.min(numDays, idx + 1),
        placeName: st,
        category: 'sightseeing',
      })),
      stays: [],
      transports: [],
      checklist: [],
      notes: share.body,
      createdAt: now,
      updatedAt: now,
    };
    await saveMicroAppData(profileId, TRAVEL_APP_ID, {
      ...tdb,
      trips: [trip, ...(tdb.trips || [])],
      updatedAt: now,
    });
    return { destination: 'Planner', message: `Cloned "${trip.title}" to Travel Planner` };
  }

  return { destination: 'Orbit Hub', message: 'Saved reference' };
}
