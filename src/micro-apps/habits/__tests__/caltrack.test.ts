import { describe, expect, it } from 'vitest';
import {
  computeActivityBurnForDate,
  computeCalTrackDayTotals,
  computeCalTrackGoalSpec,
  estimateMealOffline,
  inferMealSlotByHour,
} from '../caltrackEngine';
import type { CalTrackFoodItem, RunLog, WorkoutSession } from '../types';

const SESSIONS: WorkoutSession[] = [
  {
    id: 'ws1',
    date: '2026-12-24',
    planName: 'Push Day',
    durationMin: 48,
    totalVolumeKg: 5400,
    exercises: [],
    createdAt: '2026-12-24T08:00:00Z',
  },
];

const RUNS: RunLog[] = [
  {
    id: 'r1',
    date: '2026-12-24',
    distanceKm: 5,
    durationMin: 27,
    paceMinPerKm: 5.4,
    effort: 'moderate',
    createdAt: '2026-12-24T06:00:00Z',
  },
];

const LOGS: CalTrackFoodItem[] = [
  {
    id: 'f1',
    date: '2026-12-24',
    meal: 'Breakfast',
    name: 'Whey Oats',
    qty: 1,
    kcal: 465,
    proteinG: 36,
    carbsG: 54,
    fatG: 11,
    fiberG: 10,
    sugarG: 9,
    sodiumMg: 190,
    createdAt: '2026-12-24T08:30:00Z',
  },
  {
    id: 'f2',
    date: '2026-12-24',
    meal: 'Lunch',
    name: 'Chicken Bowl',
    qty: 1.5,
    kcal: 500,
    proteinG: 40,
    carbsG: 50,
    fatG: 12,
    fiberG: 6,
    sugarG: 3,
    sodiumMg: 400,
    createdAt: '2026-12-24T13:15:00Z',
  },
];

describe('CalTrack Diet Engine', () => {
  it('computes safe goal mode calorie & macro targets with Mifflin-St Jeor', () => {
    const cut = computeCalTrackGoalSpec({
      goalModeId: 'cut',
      weightKg: 80,
      heightCm: 176,
      age: 29,
      sex: 'male',
      activityLevel: 'moderate',
    });
    expect(cut.targetKcal).toBe(cut.tdee - 450);

    const floorFemale = computeCalTrackGoalSpec({
      goalModeId: 'cut',
      weightKg: 46,
      heightCm: 152,
      age: 35,
      sex: 'female',
      activityLevel: 'sedentary',
    });
    expect(floorFemale.targetKcal).toBeGreaterThanOrEqual(1250);
  });

  it('auto-computes exercise kcal burn from logged gym sessions and runs', () => {
    const burn = computeActivityBurnForDate('2026-12-24', SESSIONS, RUNS, 75);
    expect(burn).toBeGreaterThan(600);
    expect(computeActivityBurnForDate('2026-12-20', SESSIONS, RUNS, 75)).toBe(0);
  });

  it('sums scaled food logs, micros, hydration cups, and synced burn', () => {
    const tot = computeCalTrackDayTotals('2026-12-24', LOGS, { '2026-12-24': 6 }, SESSIONS, RUNS, 75);
    expect(tot.kcal).toBe(465 + 750);
    expect(tot.proteinG).toBe(36 + 60);
    expect(tot.fiberG).toBe(10 + 9);
    expect(tot.waterMl).toBe(1500);
    expect(tot.burnedKcal).toBeGreaterThan(600);
  });

  it('estimates South Indian & gym meals offline cleanly', () => {
    const est = estimateMealOffline('3 idli, 1 sambar, 2 egg');
    expect(est.kcal).toBeGreaterThan(350);
    expect(est.proteinG).toBeGreaterThan(18);
    expect(est.matched.length).toBeGreaterThanOrEqual(2);
    expect(inferMealSlotByHour(8)).toBe('Breakfast');
    expect(inferMealSlotByHour(13)).toBe('Lunch');
    expect(inferMealSlotByHour(17)).toBe('Snack');
    expect(inferMealSlotByHour(20)).toBe('Dinner');
  });
});
