import { describe, expect, it } from 'vitest';
import {
  looksLikeBrainDump,
  parseBrainDump,
  splitBrainDumpClauses,
} from '../brainDump';
import type { OrbisHistoryStats } from '../types';

const MOCK_HISTORY: OrbisHistoryStats = {
  categories: ['Bills', 'Food', 'Grocery', 'Transport', 'Others'],
  subCategoriesMap: {},
  accounts: ['HDFC', 'Cash'],
  hubAccount: 'HDFC',
  tokenMap: new Map(),
  categoryAccountCounts: new Map(),
  groceryNames: [{ id: 'g1', name: 'Milk', category: 'Dairy & Eggs' }],
  habitNames: [{ id: 'h1', name: 'Meditate' }],
};

describe('ORBIS Brain Dump deterministic parser', () => {
  it('splits mixed comma clauses without breaking thousand-separator numbers', () => {
    const raw =
      'Pay EB 2,000 Friday, buy milk and onions, call dentist tomorrow 4pm, leg day Thursday, meditate every morning';
    const clauses = splitBrainDumpClauses(raw);
    expect(clauses).toEqual([
      'Pay EB 2,000 Friday',
      'buy milk',
      'buy onions',
      'call dentist tomorrow 4pm',
      'leg day Thursday',
      'meditate every morning',
    ]);
  });

  it('classifies each clause into typed OrbisActions strictly offline', () => {
    const now = new Date(2026, 11, 29, 9, 0); // Tue 29 Dec 2026
    const actions = parseBrainDump(
      'Paid 450rs coffee, Pay EB 2000 Friday, buy milk and onions, call dentist tomorrow 4pm, leg day Thursday, meditate every morning',
      MOCK_HISTORY,
      [],
      now
    );

    expect(actions.length).toBe(7);
    expect(actions[0].kind).toBe('add_transaction');
    if (actions[0].kind === 'add_transaction') {
      expect(actions[0].amount).toBe(450);
    }
    expect(actions[1].kind).toBe('add_reminder');
    expect(actions[2].kind).toBe('add_grocery');
    if (actions[2].kind === 'add_grocery') {
      expect(actions[2].existingId).toBe('g1');
    }
    expect(actions[3].kind).toBe('add_grocery');
    expect(actions[4].kind).toBe('add_reminder');
    if (actions[4].kind === 'add_reminder') {
      expect(actions[4].date).toBe('2026-12-30');
      expect(actions[4].time).toBe('16:00');
    }
    expect(actions[5].kind).toBe('add_reminder');
    expect(actions[6].kind).toBe('toggle_habit');
  });

  it('detects messy multi-item notes via looksLikeBrainDump', () => {
    expect(looksLikeBrainDump('50rs tea')).toBe(false);
    expect(looksLikeBrainDump('buy milk, call mom tomorrow')).toBe(true);
  });

  it('handles empty or garbage input gracefully', () => {
    expect(parseBrainDump('', MOCK_HISTORY)).toEqual([]);
    expect(parseBrainDump('   \n ; ', MOCK_HISTORY)).toEqual([]);
  });
});
