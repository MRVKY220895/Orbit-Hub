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

export async function loadTabOrderPreferences(): Promise<Required<TabOrderPreferences>> {
  const saved = await loadSetting<TabOrderPreferences>(TAB_ORDER_SETTING_KEY, {});
  return {
    dockApps: mergeOrder(saved?.dockApps, DEFAULT_DOCK_ORDER),
    financeTabs: mergeOrder(saved?.financeTabs, DEFAULT_FINANCE_TAB_ORDER),
    tasksTabs: mergeOrder(saved?.tasksTabs, DEFAULT_TASKS_TAB_ORDER),
  };
}

export async function saveTabOrderPreferences(
  prefs: Required<TabOrderPreferences>
): Promise<void> {
  await saveSetting(TAB_ORDER_SETTING_KEY, prefs);
  window.dispatchEvent(new CustomEvent(TAB_ORDER_EVENT, { detail: prefs }));
}

export function mergeOrder(saved: string[] | undefined, defaults: string[]): string[] {
  if (!Array.isArray(saved) || saved.length === 0) return [...defaults];
  const validSet = new Set(defaults);
  const cleaned = saved.filter((id) => validSet.has(id));
  const missing = defaults.filter((id) => !cleaned.includes(id));
  return [...cleaned, ...missing];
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
