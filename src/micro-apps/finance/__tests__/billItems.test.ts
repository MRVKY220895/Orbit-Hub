import { describe, expect, it, vi } from 'vitest';
import {
  buildItemsSearchBlob,
  computeItemsTotal,
  formatItemsSummaryLine,
  guessGroceryCategoryFromName,
  isBillChargeOrFeeName,
  isGroceryLikeCategory,
  parseBillTextDetailed,
  parsePlainTextBillRows,
  parseScannedBillJson,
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

  it('parses pasted multi-line quick-commerce order text with charges, FREE delivery, and struck MRPs', () => {
    const raw = `Back.png
Order #TTJUPCHII25449

7 items

get_help.png

Delivered
Arrived in

13 MINS
7 items in order
0d4b6ad0-31a0-4299-81c4-3808f4be1cc2.png
Mee Mee Baby Wet Wipes with Aloe Vera and Vitamin E

72 pcs

2 units

₹128

₹218

57cbc067-cc29-4dc4-acc5-7fa97d6d9024.jpeg
Banana Leaves (Vazhai Elai)

5 pcs

1 unit

₹45

₹88

0fa7387d-0b3d-4616-b5d3-d2bdbb1e047d.jpeg
Onion (Vengayam)

900 g - 1 kg

1 unit

₹41

₹90

80932063-bb73-402e-b127-bd93a08cbdfe.png
Orika Red Chilli Flakes

45 g

1 unit

₹83

₹115

d733b21a-5fc5-41a4-a7cc-fe5040efb12d.jpeg
Coriander Leaves (Koththamalli) - Cleaned, with roots

80 g - 100 g

1 unit

₹11

₹30

a184e850-e561-4ebe-af03-a5a935c8f209.png
Zero Maida Whole Wheat Bread

400 g

1 unit

₹50

₹55

d303df4c-91df-4956-8133-2b951c5dda81.png
Orika Italian Seasoning

60 g

1 unit

₹89

₹145



Bill Summary

Item Total
₹741
₹447

Delivery Fee
₹35
FREE

Handling Fee
₹13

Total Bill
₹789
₹460`;

    const res = parseBillTextDetailed(raw);
    expect(res.orderId).toBe('#TTJUPCHII25449');
    expect(res.itemTotal).toBe(447);
    expect(res.billTotal).toBe(460);
    expect(res.skippedFreeCharges).toEqual(['Delivery Fee']);
    expect(res.chargeCount).toBe(1);
    expect(res.items).toHaveLength(8);
    expect(res.items[0]).toMatchObject({ name: 'Mee Mee Baby Wet Wipes with Aloe Vera and Vitamin E', qtyValue: 2, qtyUnit: 'nos', price: 128, groceryCategory: 'Personal Care' });
    expect(res.items[1]).toMatchObject({ name: 'Banana Leaves (Vazhai Elai)', qtyValue: 5, qtyUnit: 'nos', price: 45 });
    expect(res.items[2]).toMatchObject({ name: 'Onion (Vengayam)', qtyValue: 1, qtyUnit: 'kg', price: 41, groceryCategory: 'Produce' });
    expect(res.items[3]).toMatchObject({ name: 'Orika Red Chilli Flakes', qtyValue: 45, qtyUnit: 'g', price: 83, groceryCategory: 'Spices & Oils' });
    expect(res.items[4]).toMatchObject({ name: 'Coriander Leaves (Koththamalli) - Cleaned, with roots', qtyValue: 100, qtyUnit: 'g', price: 11, groceryCategory: 'Produce' });
    expect(res.items[5]).toMatchObject({ name: 'Zero Maida Whole Wheat Bread', qtyValue: 400, qtyUnit: 'g', price: 50, groceryCategory: 'Snacks & Drinks' });
    expect(res.items[6]).toMatchObject({ name: 'Orika Italian Seasoning', qtyValue: 60, qtyUnit: 'g', price: 89, groceryCategory: 'Spices & Oils' });
    expect(res.items[7]).toMatchObject({ name: 'Handling Fee', price: 13, groceryCategory: 'Other' });
    expect(isBillChargeOrFeeName(res.items[7].name)).toBe(true);
    expect(computeItemsTotal(res.items)).toBe(460);
  });

  it('merges separate charges and discounts returned by Gemini bill scan JSON', () => {
    const parsed = parseScannedBillJson(JSON.stringify({
      merchant: 'Zepto',
      orderId: '#TTJUPCHII25449',
      date: '2027-01-02',
      total: 410,
      items: [
        { name: 'Onion (Vengayam)', qtyValue: 1, qtyUnit: 'kg', price: 41, groceryCategory: 'Produce' },
        { name: 'Handling Fee', price: 13, isCharge: true },
        { name: 'Bread', qtyValue: 400, qtyUnit: 'g', price: 406 },
      ],
      charges: [
        { name: 'Handling Fee', amount: 13 }, // duplicate -> deduped
        { name: 'Platform Fee', amount: 5 },
        { name: 'Coupon Discount', amount: 55 },
      ],
    }));

    expect(parsed).not.toBeNull();
    expect(parsed!.orderId).toBe('#TTJUPCHII25449');
    expect(parsed!.total).toBe(410);
    expect(parsed!.chargeCount).toBe(3);
    expect(parsed!.items.find((i) => i.name === 'Platform Fee')?.price).toBe(5);
    expect(parsed!.items.find((i) => i.name === 'Coupon Discount')?.price).toBe(-55);
    expect(parsed!.items.filter((i) => i.name === 'Handling Fee')).toHaveLength(1);
    expect(computeItemsTotal(parsed!.items)).toBe(410);
  });
});
