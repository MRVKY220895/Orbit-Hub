import { describe, expect, it } from 'vitest';
import {
  buildBodyAndRunsCsv,
  buildDietLogsCsv,
  buildFitnessSummaryJson,
  buildGymSessionsCsv,
} from '../fitnessExport';
import type { HabitsDatabase } from '../types';

const sampleDb: HabitsDatabase = {
  version: 2,
  habits: [
    {
      id: 'h1',
      name: 'Stretch',
      color: '#10B981',
      targetPerWeek: 5,
      completedDates: ['2026-12-01', '2026-12-20'],
      createdAt: '2026-12-01T00:00:00.000Z',
    },
  ],
  workoutPlans: [],
  workoutSessions: [
    {
      id: 's1',
      date: '2026-12-05',
      planName: 'Old Push',
      durationMin: 45,
      totalVolumeKg: 1000,
      exercises: [],
      createdAt: '2026-12-05T08:00:00.000Z',
    },
    {
      id: 's2',
      date: '2026-12-22',
      planName: 'Upper A, "Heavy"',
      durationMin: 60,
      totalVolumeKg: 2400,
      overloadPct: -2.5,
      prHighlights: ['Bench 80x5'],
      notes: '=SUM(A1:A2)',
      exercises: [
        {
          exerciseName: 'Bench Press',
          muscleGroup: 'Chest',
          sets: [
            { weightKg: 40, reps: 10, done: true, type: 'W' },
            { weightKg: 80, reps: 5, done: true, type: 'N' },
          ],
        },
      ],
      createdAt: '2026-12-22T08:00:00.000Z',
    },
  ],
  bodyWeights: [
    { id: 'w1', date: '2026-12-22', weightKg: 74.5, note: 'Morning fasted' },
  ],
  runs: [
    {
      id: 'r1',
      date: '2026-12-23',
      distanceKm: 5,
      durationMin: 28,
      paceMinPerKm: 5.6,
      effort: 'moderate',
      route: 'Park Loop',
      createdAt: '2026-12-23T06:00:00.000Z',
    },
  ],
  calTrackLogs: [
    {
      id: 'f1',
      date: '2026-12-22',
      time: '13:00',
      meal: 'Lunch',
      name: 'Chicken Bowl',
      qty: 2,
      kcal: 500,
      proteinG: 40,
      carbsG: 50,
      fatG: 12,
      fiberG: 6,
      sugarG: 3,
      sodiumMg: 450,
      ingredientsText: 'Rice, chicken, veggies',
      source: 'manual',
      createdAt: '2026-12-22T07:30:00.000Z',
    },
  ],
  calTrackWaterCups: {
    '2026-12-22': 8,
    '2026-12-23': 6,
  },
  monthlyRunGoalKm: 60,
  updatedAt: '2026-12-23T10:00:00.000Z',
};

describe('fitnessExport', () => {
  it('exports gym sets with cutoff filtering, CSV escaping, and formula neutralization', () => {
    const csv = buildGymSessionsCsv(sampleDb, '2026-12-15');
    expect(csv).not.toContain('Old Push');
    expect(csv).toContain('"Upper A, ""Heavy"""');
    expect(csv).toContain("'=SUM(A1:A2)");
    // Numeric negative overload stays numeric (not prefixed with apostrophe)
    expect(csv).toContain(',-2.5,');
    // Warmup set has 0 working volume, normal set has 400
    expect(csv).toContain(',W,40,10,Yes,0,');
    expect(csv).toContain(',N,80,5,Yes,400,');
  });

  it('exports diet items scaled by qty plus water-only days', () => {
    const csv = buildDietLogsCsv(sampleDb, '2026-12-15');
    expect(csv).toContain('Chicken Bowl,2,,1000,80,100,24,12,6,900,');
    expect(csv).toContain('2.00');
    expect(csv).toContain('2026-12-23,,Hydration,Water logged only,6,cups,0,0,0,0,0,0,0,,water,1.50');
  });

  it('exports body weights, runs, and filtered JSON bundle', () => {
    const brCsv = buildBodyAndRunsCsv(sampleDb, '2026-12-15');
    expect(brCsv).toContain('2026-12-22,Body Weight,74.5 kg,,,Morning fasted');
    expect(brCsv).toContain('2026-12-23,Run,5 km,28,5.60 min/km (moderate),Park Loop');

    const json = JSON.parse(buildFitnessSummaryJson(sampleDb, '2026-12-15'));
    expect(json.app).toBe('Orbit Hub');
    expect(json.workoutSessions).toHaveLength(1);
    expect(json.dietLogs).toHaveLength(1);
    expect(json.waterCupsByDate['2026-12-23']).toBe(6);
    expect(json.habits[0].completedDates).toEqual(['2026-12-20']);
  });
});
