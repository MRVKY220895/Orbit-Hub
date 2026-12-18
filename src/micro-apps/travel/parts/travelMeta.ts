import type { StopCategory } from '../types';

export type TripTab = 'itinerary' | 'stays' | 'transport' | 'budget' | 'splits' | 'checklist';

export const STOP_CAT_META: Record<StopCategory, { label: string; cls: string }> = {
  sightseeing: { label: 'Sightseeing', cls: 'bg-indigo-500/15 text-indigo-300' },
  food: { label: 'Food / Cafe', cls: 'bg-amber-500/15 text-amber-300' },
  nature: { label: 'Nature / View', cls: 'bg-emerald-500/15 text-emerald-300' },
  shopping: { label: 'Shopping', cls: 'bg-pink-500/15 text-pink-300' },
  transit: { label: 'Transit', cls: 'bg-cyan-500/15 text-cyan-300' },
  relax: { label: 'Relax / Stay', cls: 'bg-purple-500/15 text-purple-300' },
};
