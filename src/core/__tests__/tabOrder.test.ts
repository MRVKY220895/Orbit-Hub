import { describe, expect, it } from 'vitest';
import {
  applyItemOrder,
  countVisibleItems,
  DEFAULT_DOCK_ORDER,
  DEFAULT_FINANCE_TAB_ORDER,
  DEFAULT_TASKS_TAB_ORDER,
  filterVisibleItems,
  mergeOrder,
  normalizeTabOrderPreferences,
  sanitizeHiddenIds,
  toggleHiddenId,
} from '../tabOrder';

describe('tabOrder & visibility engine', () => {
  it('merges saved order while deduplicating and appending new defaults', () => {
    const merged = mergeOrder(['arcade', 'invalid', 'arcade', 'finance'], DEFAULT_DOCK_ORDER);
    expect(merged[0]).toBe('arcade');
    expect(merged[1]).toBe('finance');
    expect(merged).toHaveLength(DEFAULT_DOCK_ORDER.length);
    expect(merged).not.toContain('invalid');
    expect(new Set(merged).size).toBe(DEFAULT_DOCK_ORDER.length);
  });

  it('sanitizes hidden IDs and never hides every item in a group', () => {
    expect(sanitizeHiddenIds(['bogus', 'arcade', 'arcade'], DEFAULT_DOCK_ORDER)).toEqual([
      'arcade',
    ]);
    const allHidden = sanitizeHiddenIds([...DEFAULT_DOCK_ORDER], DEFAULT_DOCK_ORDER);
    expect(allHidden).toHaveLength(DEFAULT_DOCK_ORDER.length - 1);
    expect(allHidden).not.toContain(DEFAULT_DOCK_ORDER[0]);
  });

  it('filters visible items and falls back if corrupt prefs hide everything', () => {
    const items = DEFAULT_DOCK_ORDER.map((id) => ({ id }));
    const visible = filterVisibleItems(items, ['arcade', 'community']);
    expect(visible.map((i) => i.id)).toEqual(['finance', 'tasks', 'habits', 'travel']);

    const corrupt = filterVisibleItems(items, DEFAULT_DOCK_ORDER);
    expect(corrupt).toHaveLength(DEFAULT_DOCK_ORDER.length);
  });

  it('toggles visibility while blocking hiding the last remaining visible item', () => {
    let hidden = toggleHiddenId([], DEFAULT_DOCK_ORDER, 'arcade');
    expect(hidden).toEqual(['arcade']);

    hidden = toggleHiddenId(hidden, DEFAULT_DOCK_ORDER, 'arcade');
    expect(hidden).toEqual([]);

    const fiveHidden = DEFAULT_DOCK_ORDER.slice(1);
    const blocked = toggleHiddenId(fiveHidden, DEFAULT_DOCK_ORDER, DEFAULT_DOCK_ORDER[0]);
    expect(blocked).toEqual(fiveHidden);
    expect(countVisibleItems(DEFAULT_DOCK_ORDER, blocked)).toBe(1);
  });

  it('normalizes partial legacy preferences backward-compatibly', () => {
    const norm = normalizeTabOrderPreferences({
      dockApps: ['tasks', 'finance'],
    });
    expect(norm.dockApps[0]).toBe('tasks');
    expect(norm.financeTabs).toEqual(DEFAULT_FINANCE_TAB_ORDER);
    expect(norm.tasksTabs).toEqual(DEFAULT_TASKS_TAB_ORDER);
    expect(norm.hiddenDockApps).toEqual([]);
    expect(norm.hiddenFinanceTabs).toEqual([]);
    expect(norm.hiddenTasksTabs).toEqual([]);
  });

  it('applies custom order cleanly', () => {
    const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(applyItemOrder(items, ['c', 'a', 'b']).map((i) => i.id)).toEqual(['c', 'a', 'b']);
  });
});
