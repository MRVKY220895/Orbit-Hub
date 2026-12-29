import { describe, expect, it } from 'vitest';
import { predictTransactionCategory } from '../smartCategorize';
import type { Transaction } from '../types';

const now = Date.parse('2026-12-29T12:00:00Z');
const categories = ['Food', 'Bills', 'Transport', 'Health', 'Entertainment', 'Grocery', 'Salary', 'Others'];
const subCategoriesMap: Record<string, string[]> = {
  Food: ['Veggies/NonVeg, Fruits & Eatables', 'Snacks', 'Dining Out'],
  Bills: ['Internet', 'Electricity (EB)', 'Mobile Recharge'],
  Transport: ['Petrol / Fuel', 'Cab / Auto'],
  Grocery: ['Milk & Dairy', 'Provisions'],
};

function makeTx(partial: Partial<Transaction> & Pick<Transaction, 'id' | 'category'>): Transaction {
  return {
    timestamp: '2026-12-20T10:00:00Z',
    displayTime: '10:00 AM',
    type: 'expense',
    amount: 250,
    account: 'HDFC',
    notes: '',
    updatedAt: '2026-12-20T10:00:00Z',
    ...partial,
  };
}

describe('predictTransactionCategory', () => {
  it('prefers exact & frequent past transaction notes over static keywords', () => {
    const transactions: Transaction[] = [
      makeTx({ id: 't1', category: 'Bills', subCategory: 'Internet', notes: 'Airtel fiber 6 months' }),
      makeTx({ id: 't2', category: 'Bills', subCategory: 'Internet', notes: 'Airtel broadband bill' }),
      makeTx({ id: 't3', category: 'Food', subCategory: 'Snacks', notes: 'Zepto' }),
      makeTx({ id: 't4', category: 'Food', subCategory: 'Veggies/NonVeg, Fruits & Eatables', notes: 'Zepto veggies order' }),
      makeTx({ id: 't5', category: 'Food', subCategory: 'Veggies/NonVeg, Fruits & Eatables', notes: 'Zepto morning order' }),
    ];

    const airtel = predictTransactionCategory({
      text: 'airtel',
      type: 'expense',
      transactions,
      categories,
      subCategoriesMap,
      now,
    });
    expect(airtel.best?.category).toBe('Bills');
    expect(airtel.best?.subCategory).toBe('Internet');
    expect(airtel.best?.source).toBe('history');
    expect((airtel.best?.confidence ?? 0) >= 0.7).toBe(true);

    const zepto = predictTransactionCategory({
      text: 'zepto',
      type: 'expense',
      transactions,
      categories,
      subCategoriesMap,
      now,
    });
    expect(zepto.best?.category).toBe('Food');
    expect(zepto.best?.subCategory).toBe('Veggies/NonVeg, Fruits & Eatables');
  });

  it('infers category & sub-category from itemized row names when note is empty', () => {
    const transactions: Transaction[] = [
      makeTx({
        id: 't1',
        category: 'Food',
        subCategory: 'Veggies/NonVeg, Fruits & Eatables',
        notes: 'Market',
        items: [{ id: 'i1', name: 'Tomato', price: 60 }, { id: 'i2', name: 'Onion', price: 80 }],
      }),
    ];

    const res = predictTransactionCategory({
      text: '',
      itemNames: ['Tomato', 'Carrot'],
      type: 'expense',
      transactions,
      categories,
      subCategoriesMap,
      now,
    });
    expect(res.best?.category).toBe('Food');
    expect(res.best?.subCategory).toBe('Veggies/NonVeg, Fruits & Eatables');
    expect(res.best?.source).toBe('history_item');
  });

  it('handles small typos via fuzzy matching against past notes and falls back to keywords', () => {
    const transactions: Transaction[] = [
      makeTx({ id: 't1', category: 'Transport', subCategory: 'Petrol / Fuel', notes: 'IndianOil petrol' }),
    ];

    const fuzzy = predictTransactionCategory({
      text: 'indianoil petorl',
      type: 'expense',
      transactions,
      categories,
      subCategoriesMap,
      now,
    });
    expect(fuzzy.best?.category).toBe('Transport');
    expect(fuzzy.best?.subCategory).toBe('Petrol / Fuel');

    const fallback = predictTransactionCategory({
      text: 'evening filter coffee',
      type: 'expense',
      transactions: [],
      categories,
      subCategoriesMap,
      now,
    });
    expect(fallback.best?.category).toBe('Food');
    expect(fallback.best?.subCategory).toBe('Snacks');
    expect(fallback.best?.source).toBe('keyword');
  });

  it('ignores soft-deleted transactions and never categorizes transfers', () => {
    const transactions: Transaction[] = [
      makeTx({ id: 't1', category: 'Shopping', notes: 'secret deleted', deletedAt: '2026-12-25T00:00:00Z' }),
    ];
    expect(
      predictTransactionCategory({
        text: 'secret deleted',
        type: 'expense',
        transactions,
        categories,
        subCategoriesMap,
        now,
      }).best
    ).toBeNull();

    expect(
      predictTransactionCategory({
        text: 'petrol',
        type: 'transfer',
        transactions: [],
        categories,
        subCategoriesMap,
        now,
      }).best
    ).toBeNull();
  });
});
