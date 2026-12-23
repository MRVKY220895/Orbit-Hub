import { loadSetting, saveSetting } from './db';
import type { TabOrderPreferences } from './types';

export const TAB_ORDER_SETTING_KEY = 'orbitTabOrderPrefs';
export const TAB_ORDER_EVENT = 'orbit:tab-order-updated';

export const DEFAULT_DOCK_ORDER = ['finance', 'tasks', 'habits', 'travel', 'arcade', 'community'];

// Accounts is placed immediately next to Overview by default
export const DEFAULT_FINANCE_TAB_ORDER = [
  'overview',
  'accounts',
  'ledger',
  'splits',
  'budgets',
  'subs',
  'analytics',
  'profile',
  'settings',
];

export const DEFAULT_TASKS_TAB_ORDER = [
  'dashboard',
  'tasks',
  'calendar',
  'checklists',
  'shopping',
  'lifestyle',
  'goals',
  'notes',
  'focus',
  'vault',
];

export const DOCK_LABELS: Record<string, string> = {
  finance: 'Finances',
  tasks: 'Life Desk',
  habits: 'Habits & Fitness',
  travel: 'Planner',
  arcade: 'Arcade',
  community: 'Community',
};

export const FINANCE_TAB_LABELS: Record<string, string> = {
  overview: 'Overview',
  accounts: 'Accounts',
  ledger: 'Ledger',
  splits: 'Splits',
  budgets: 'Bills & Targets',
  subs: 'Subs & Staff',
  analytics: 'Analytics',
  profile: 'Wealth & Loans',
  settings: 'Settings',
};

export const TASKS_TAB_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  tasks: 'Tasks',
  calendar: 'Calendar & Reminders',
  checklists: 'Checklists',
  shopping: 'Home & Shop',
  lifestyle: 'Media & Journal',
  goals: 'Life Goals',
  notes: 'Notes',
  focus: 'Focus & Pomodoro',
  vault: 'Personal Vault',
};

export type TabGroupKey = 'dockApps' | 'financeTabs' | 'tasksTabs';
export type HiddenGroupKey = 'hiddenDockApps' | 'hiddenFinanceTabs' | 'hiddenTasksTabs';

export const GROUP_HIDDEN_KEY: Record<TabGroupKey, HiddenGroupKey> = {
  dockApps: 'hiddenDockApps',
  financeTabs: 'hiddenFinanceTabs',
  tasksTabs: 'hiddenTasksTabs',
};

export const GROUP_DEFAULTS: Record<TabGroupKey, string[]> = {
  dockApps: DEFAULT_DOCK_ORDER,
  financeTabs: DEFAULT_FINANCE_TAB_ORDER,
  tasksTabs: DEFAULT_TASKS_TAB_ORDER,
};

export function createDefaultTabPrefs(): Required<TabOrderPreferences> {
  return {
    dockApps: [...DEFAULT_DOCK_ORDER],
    financeTabs: [...DEFAULT_FINANCE_TAB_ORDER],
    tasksTabs: [...DEFAULT_TASKS_TAB_ORDER],
    hiddenDockApps: [],
    hiddenFinanceTabs: [],
    hiddenTasksTabs: [],
  };
}

export function mergeOrder(saved: string[] | undefined, defaults: string[]): string[] {
  if (!Array.isArray(saved) || saved.length === 0) return [...defaults];
  const validSet = new Set(defaults);
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const id of saved) {
    if (validSet.has(id) && !seen.has(id)) {
      seen.add(id);
      cleaned.push(id);
    }
  }
  const missing = defaults.filter((id) => !seen.has(id));
  return [...cleaned, ...missing];
}

/**
 * Deduplicate & validate hidden IDs, guaranteeing at least 1 item stays visible
 * so users can never accidentally lock themselves out of an entire module.
 */
export function sanitizeHiddenIds(
  hidden: string[] | undefined,
  defaults: string[],
  protectedIds: string[] = []
): string[] {
  if (!Array.isArray(hidden) || hidden.length === 0) return [];
  const validSet = new Set(defaults);
  const protectedSet = new Set(protectedIds);
  const unique: string[] = [];
  for (const id of hidden) {
    if (validSet.has(id) && !protectedSet.has(id) && !unique.includes(id)) {
      unique.push(id);
    }
  }
  if (unique.length >= defaults.length) {
    // Keep the first default item visible as a safety fallback
    return unique.filter((id) => id !== defaults[0]);
  }
  return unique;
}

export function normalizeTabOrderPreferences(
  raw: TabOrderPreferences | null | undefined
): Required<TabOrderPreferences> {
  return {
    dockApps: mergeOrder(raw?.dockApps, DEFAULT_DOCK_ORDER),
    financeTabs: mergeOrder(raw?.financeTabs, DEFAULT_FINANCE_TAB_ORDER),
    tasksTabs: mergeOrder(raw?.tasksTabs, DEFAULT_TASKS_TAB_ORDER),
    hiddenDockApps: sanitizeHiddenIds(raw?.hiddenDockApps, DEFAULT_DOCK_ORDER),
    hiddenFinanceTabs: sanitizeHiddenIds(raw?.hiddenFinanceTabs, DEFAULT_FINANCE_TAB_ORDER),
    hiddenTasksTabs: sanitizeHiddenIds(raw?.hiddenTasksTabs, DEFAULT_TASKS_TAB_ORDER),
  };
}

export async function loadTabOrderPreferences(): Promise<Required<TabOrderPreferences>> {
  let localFallback: TabOrderPreferences | undefined;
  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(TAB_ORDER_SETTING_KEY);
      if (raw) localFallback = JSON.parse(raw) as TabOrderPreferences;
    } catch {
      // ignore invalid JSON
    }
  }
  const saved = await loadSetting<TabOrderPreferences | null>(TAB_ORDER_SETTING_KEY, null);
  return normalizeTabOrderPreferences(saved ?? localFallback ?? {});
}

export async function saveTabOrderPreferences(
  prefs: Required<TabOrderPreferences>,
  opts?: { skipCloudNotify?: boolean }
): Promise<Required<TabOrderPreferences>> {
  const normalized = normalizeTabOrderPreferences(prefs);
  await saveSetting(TAB_ORDER_SETTING_KEY, normalized);
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(TAB_ORDER_SETTING_KEY, JSON.stringify(normalized));
    } catch {
      // ignore quota errors
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(TAB_ORDER_EVENT, { detail: normalized }));
    if (!opts?.skipCloudNotify) {
      window.dispatchEvent(
        new CustomEvent('orbit-pref-updated', { detail: { key: TAB_ORDER_SETTING_KEY } })
      );
    }
  }
  return normalized;
}

export async function syncTabPrefsFromLocalStorage(): Promise<void> {
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem(TAB_ORDER_SETTING_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as TabOrderPreferences;
    const normalized = normalizeTabOrderPreferences(parsed);
    await saveSetting(TAB_ORDER_SETTING_KEY, normalized);
    window.dispatchEvent(new CustomEvent(TAB_ORDER_EVENT, { detail: normalized }));
  } catch {
    // ignore invalid synced pref
  }
}

export function applyItemOrder<T extends { id: string }>(
  items: T[],
  preferredIds: string[]
): T[] {
  const indexMap = new Map(preferredIds.map((id, idx) => [id, idx]));
  return [...items].sort((a, b) => {
    const ai = indexMap.has(a.id) ? indexMap.get(a.id)! : 999;
    const bi = indexMap.has(b.id) ? indexMap.get(b.id)! : 999;
    return ai - bi;
  });
}

export function filterVisibleItems<T extends { id: string }>(
  items: T[],
  hiddenIds: string[] | undefined
): T[] {
  if (!Array.isArray(hiddenIds) || hiddenIds.length === 0) return items;
  const hiddenSet = new Set(hiddenIds);
  const visible = items.filter((item) => !hiddenSet.has(item.id));
  // Safety guarantee: never return an empty list if preferences got corrupted
  return visible.length > 0 ? visible : items;
}

export function toggleHiddenId(
  hiddenIds: string[],
  defaults: string[],
  targetId: string
): string[] {
  const isHidden = hiddenIds.includes(targetId);
  if (isHidden) {
    return hiddenIds.filter((id) => id !== targetId);
  }
  const visibleCount = defaults.filter((id) => !hiddenIds.includes(id)).length;
  if (visibleCount <= 1) {
    return hiddenIds;
  }
  return sanitizeHiddenIds([...hiddenIds, targetId], defaults);
}

export function countVisibleItems(defaults: string[], hiddenIds: string[]): number {
  const hiddenSet = new Set(hiddenIds);
  return defaults.filter((id) => !hiddenSet.has(id)).length;
}
