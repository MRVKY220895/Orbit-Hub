import type { BillFrequency } from '../../types';

export const BILL_FREQ_MONTHS: Record<BillFrequency, number> = {
  monthly: 1,
  bimonthly: 2,
  quarterly: 3,
  'half-yearly': 6,
  yearly: 12,
};

export const QUICK_PRESETS = [
  { label: 'Veggies', category: 'Food', account: '' },
  { label: 'Grocery', category: 'Food', account: '' },
  { label: 'Milk', category: 'Food', account: '' },
  { label: 'Petrol', category: 'Transport', account: '' },
  { label: 'Entertainment', category: 'Entertainment', account: '' },
];
