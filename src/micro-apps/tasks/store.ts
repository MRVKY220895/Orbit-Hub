import { loadMicroAppData, saveMicroAppData } from '../../core/db';
import type { TasksDatabase } from './types';

export const TASKS_APP_ID = 'tasks';

export function createEmptyTasksDB(): TasksDatabase {
  return {
    version: 1,
    tasks: [],
    updatedAt: new Date().toISOString(),
  };
}

export async function loadTasksDB(profileId: string): Promise<TasksDatabase> {
  const existing = await loadMicroAppData<TasksDatabase>(profileId, TASKS_APP_ID);
  if (existing && Array.isArray(existing.tasks)) {
    return existing;
  }
  const clean = createEmptyTasksDB();
  await saveMicroAppData(profileId, TASKS_APP_ID, clean);
  return clean;
}

export async function saveTasksDB(profileId: string, db: TasksDatabase): Promise<TasksDatabase> {
  const next: TasksDatabase = {
    ...db,
    updatedAt: new Date().toISOString(),
  };
  await saveMicroAppData(profileId, TASKS_APP_ID, next);
  return next;
}

function mergeByKey<T extends { updatedAt?: string; createdAt?: string }>(
  localList: T[] | undefined,
  remoteList: T[] | undefined,
  keyFn: (item: T) => string
): T[] {
  const map = new Map<string, T>();
  for (const item of localList || []) {
    map.set(keyFn(item), item);
  }
  for (const item of remoteList || []) {
    const key = keyFn(item);
    const existing = map.get(key);
    const itemTs = new Date(item.updatedAt || item.createdAt || 0).getTime();
    const existTs = existing ? new Date(existing.updatedAt || existing.createdAt || 0).getTime() : -1;
    if (!existing || itemTs > existTs) {
      map.set(key, item);
    }
  }
  return Array.from(map.values()).sort((a, b) => keyFn(a).localeCompare(keyFn(b)));
}

function tasksContentCount(db: TasksDatabase): number {
  return (
    (db.tasks?.length || 0) +
    (db.reminders?.length || 0) +
    (db.groceryItems?.length || 0) +
    (db.groceryMasterItems?.length || 0) +
    (db.wishlistItems?.length || 0) +
    (db.recipes?.length || 0) +
    (db.mealPlanEntries?.length || 0) +
    (db.mealPlanTemplates?.length || 0) +
    (db.reusableChecklists?.length || 0) +
    (db.watchlist?.length || 0) +
    (db.goals?.length || 0) +
    (db.notePages?.length || 0) +
    (db.noteSections?.length || 0) +
    (db.focusSessions?.length || 0) +
    (db.journalEntries?.length || 0) +
    (db.calendarImages ? Object.keys(db.calendarImages).length : 0)
  );
}

/**
 * Deterministic CRDT-style merger for LifeDesk (Tasks, Recipes, Meal Planner, Grocery, Checklists, Watchlist).
 * Prevents concurrent Web + Desktop edits from overwriting each other during cloud delta sync.
 */
export function mergeTasksDatabases(local: TasksDatabase, remote: TasksDatabase): TasksDatabase {
  const localTs = new Date(local.updatedAt || 0).getTime();
  const remoteTs = new Date(remote.updatedAt || 0).getTime();
  const localEmpty = tasksContentCount(local) === 0;
  const remoteEmpty = tasksContentCount(remote) === 0;
  const preferLocal =
    remoteEmpty && !localEmpty
      ? true
      : localEmpty && !remoteEmpty
      ? false
      : localTs >= remoteTs;

  const mergedTasks = mergeByKey(local.tasks, remote.tasks, (t) => t.id);
  const mergedRecipes = mergeByKey(local.recipes, remote.recipes, (r) => r.id);
  const mergedMealEntries = mergeByKey(
    local.mealPlanEntries,
    remote.mealPlanEntries,
    (m) => `${m.date}::${m.slot}`
  );
  const mergedMealTemplates = mergeByKey(
    local.mealPlanTemplates,
    remote.mealPlanTemplates,
    (t) => t.id
  );
  const mergedGrocery = mergeByKey(local.groceryItems, remote.groceryItems, (g) => g.id);
  const mergedGroceryMaster =
    (local.groceryMasterItems?.length || 0) === 0 && (remote.groceryMasterItems?.length || 0) > 0
      ? remote.groceryMasterItems
      : (remote.groceryMasterItems?.length || 0) === 0 && (local.groceryMasterItems?.length || 0) > 0
      ? local.groceryMasterItems
      : preferLocal
      ? local.groceryMasterItems ?? remote.groceryMasterItems
      : remote.groceryMasterItems ?? local.groceryMasterItems;

  return {
    ...(preferLocal ? remote : local),
    ...(preferLocal ? local : remote),
    version: Math.max(local.version || 1, remote.version || 1),
    tasks: mergedTasks,
    reminders: mergeByKey(local.reminders, remote.reminders, (r) => r.id),
    goals: mergeByKey(local.goals, remote.goals, (g) => g.id),
    groceryItems: mergedGrocery,
    groceryMasterItems: mergedGroceryMaster,
    wishlistItems: mergeByKey(local.wishlistItems, remote.wishlistItems, (w) => w.id),
    recipes: mergedRecipes,
    mealPlanEntries: mergedMealEntries,
    mealPlanTemplates: mergedMealTemplates,
    creatorProfileHandle: preferLocal
      ? local.creatorProfileHandle || remote.creatorProfileHandle
      : remote.creatorProfileHandle || local.creatorProfileHandle,
    reusableChecklists: mergeByKey(local.reusableChecklists, remote.reusableChecklists, (c) => c.id),
    watchlist: mergeByKey(local.watchlist, remote.watchlist, (w) => w.id),
    journalEntries: mergeByKey(local.journalEntries, remote.journalEntries, (j) => j.date),
    encryptedVault:
      local.encryptedVault && remote.encryptedVault
        ? new Date(remote.encryptedVault.updatedAt || 0).getTime() >
          new Date(local.encryptedVault.updatedAt || 0).getTime()
          ? remote.encryptedVault
          : local.encryptedVault
        : local.encryptedVault || remote.encryptedVault,
    updatedAt: new Date(Math.max(localTs, remoteTs)).toISOString(),
  };
}

export function getDeadlineBadge(dueDate?: string): {
  label: string;
  tone: 'overdue' | 'today' | 'soon' | 'future' | 'none';
} {
  if (!dueDate) return { label: '', tone: 'none' };
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  if (dueDate < todayKey) {
    const diffMs = new Date(`${todayKey}T00:00:00`).getTime() - new Date(`${dueDate}T00:00:00`).getTime();
    const days = Math.max(1, Math.round(diffMs / 86400000));
    return { label: `${days}d overdue`, tone: 'overdue' };
  }
  if (dueDate === todayKey) {
    return { label: 'Due Today', tone: 'today' };
  }
  const diffMs = new Date(`${dueDate}T00:00:00`).getTime() - new Date(`${todayKey}T00:00:00`).getTime();
  const days = Math.round(diffMs / 86400000);
  if (days === 1) return { label: 'Tomorrow', tone: 'soon' };
  if (days <= 3) return { label: `In ${days}d`, tone: 'soon' };
  const d = new Date(`${dueDate}T00:00:00`);
  return {
    label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    tone: 'future',
  };
}
