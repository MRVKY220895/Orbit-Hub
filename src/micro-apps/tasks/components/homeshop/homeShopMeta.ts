import { formatMoney, getActiveCurrency } from '../../../../core/currency';
import { logDiagnostic } from '../../../../core/diagnostics';
import type { GroceryPantryItem, PantryStockStatus } from '../../types';

export const GROCERY_CATS: GroceryPantryItem['category'][] = [
  'Produce',
  'Dairy & Eggs',
  'Grains & Staples',
  'Spices & Oils',
  'Snacks & Drinks',
  'Cleaning & Home',
  'Personal Care',
  'Other',
];

export const STOCK_META: Record<PantryStockStatus, { label: string; cls: string }> = {
  out_of_stock: { label: 'Need to Buy', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  running_low: { label: 'Running Low', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  in_pantry: { label: 'In Pantry', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
};

export const formatINR = (n: number) =>
  formatMoney(n || 0, getActiveCurrency(), { decimals: 0 });

export function playCookChime() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.82);
  } catch (err) {
    logDiagnostic('homeShop.playCookChime', err);
  }
}
