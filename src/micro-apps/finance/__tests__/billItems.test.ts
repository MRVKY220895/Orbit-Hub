import { describe, expect, it, vi } from 'vitest';
import {
  buildItemsSearchBlob,
  computeItemsTotal,
  formatItemsSummaryLine,
  guessGroceryCategoryFromName,
  isGroceryLikeCategory,
  parsePlainTextBillRows,
  syncReceiptItemsToGrocery,
} from '../billItems';
import type { TasksDatabase } from '../../tasks/types';

const mockStore = new Map<string, unknown>();

vi.mock('../../../core/db', () => ({
  loadMicroAppData: vi.fn(async (profileId: string, appId: string) => mockStore.get(`${profileId}:${appId}`) ?? null),
  saveMicroAppData: vi.fn(async (profileId: string, appId: string, data: unknown) => {
    mockStore.set(`${profileId}:${appId}`, data);
  }),
}));

describe('Transaction itemized bill rows & Grocery pantry sync', () => {
  it('parses offline pasted WhatsApp / SMS bill lines cleanly and ignores totals', () => {
    const parsed = parsePlainTextBillRows(
      [
        '1. Tomato 1kg 60',
        'Onion - 2 kg - ₹90',
        'Carrot 500g = Rs. 45.50',
        '• Coriander ₹20',
        'Total ₹215.50',
        'GST 0',
      ].join('\n')
    );

    expect(parsed).toHaveLength(4);
    expect(parsed[0]).toMatchObject({ name: 'Tomato', qtyValue: 1, qtyUnit: 'kg', qty: '1 kg', price: 60, groceryCategory: 'Produce' });
    expect(parsed[1]).toMatchObject({ name: 'Onion', qtyValue: 2, qtyUnit: 'kg', price: 90 });
    expect(parsed[2]).toMatchObject({ name: 'Carrot', qtyValue: 500, qtyUnit: 'g', price: 45.5 });
    expect(parsed[3]).toMatchObject({ name: 'Coriander', price: 20 });
    expect(computeItemsTotal(parsed)).toBe(215.5);
    expect(formatItemsSummaryLine(parsed, 2)).toContain('(+2 more)');
    expect(buildItemsSearchBlob(parsed)).toContain('carrot');
  });

  it('classifies grocery categories and keywords accurately', () => {
    expect(isGroceryLikeCategory('Food', 'Vegetables')).toBe(true);
    expect(isGroceryLikeCategory('Grocery', '')).toBe(true);
    expect(isGroceryLikeCategory('Bills', 'Electricity')).toBe(false);
    expect(guessGroceryCategoryFromName('Fresh Tomato')).toBe('Produce');
    expect(guessGroceryCategoryFromName('Aavin Milk')).toBe('Dairy & Eggs');
    expect(guessGroceryCategoryFromName('Ponni Rice')).toBe('Grains & Staples');
    expect(guessGroceryCategoryFromName('Dish Wash Liquid')).toBe('Cleaning & Home');
  });

  it('syncs bought bill rows into Life Desk Grocery Pantry (updates existing & inserts new)', async () => {
    mockStore.clear();
    const initialTasks: TasksDatabase = {
      version: 1,
      tasks: [],
      reminders: [],
      groceryItems: [
        {
          id: 'g_tomato',
          name: 'Tomato',
          qty: '500 g',
          qtyValue: 500,
          qtyUnit: 'g',
          category: 'Produce',
          stockStatus: 'out_of_stock',
          checked: true,
          estPrice: 30,
          updatedAt: '2026-12-20T00:00:00Z',
        },
      ],
      updatedAt: '2026-12-20T00:00:00Z',
    };
    mockStore.set('prof_1:tasks', initialTasks);

    const res = await syncReceiptItemsToGrocery(
      'prof_1',
      [
        { id: 'li1', name: 'Tomato', qtyValue: 1, qtyUnit: 'kg', qty: '1 kg', price: 60 },
        { id: 'li2', name: 'Onion', qtyValue: 2, qtyUnit: 'kg', qty: '2 kg', price: 90 },
      ],
      '2026-12-29'
    );

    expect(res.updatedCount).toBe(1);
    expect(res.addedCount).toBe(1);
    expect(res.linkedItems[0].groceryItemId).toBe('g_tomato');

    const saved = mockStore.get('prof_1:tasks') as TasksDatabase;
    const items = saved.groceryItems || [];
    const tomato = items.find((g) => g.id === 'g_tomato');
    const onion = items.find((g) => g.name === 'Onion');
    expect(tomato).toMatchObject({ stockStatus: 'in_pantry', checked: false, estPrice: 60, qty: '1 kg', lastCheckedOn: '2026-12-29' });
    expect(onion).toMatchObject({ stockStatus: 'in_pantry', checked: false, estPrice: 90, qty: '2 kg', category: 'Produce' });
  });
});
