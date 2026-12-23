import { describe, expect, it } from 'vitest';
import {
  computeBodyWeightAnalytics,
  computeExerciseRecords,
  computeFitnessScore,
  computeMuscleGroupBalance,
  computeMuscleRecovery,
  computePlateBreakdown,
  computeSessionOverloadPct,
  estimate1RM,
  formatDayLabelFromSchedule,
  inferDefaultWeeklySchedule,
} from '../fitnessAnalytics';
import { decodeSplitShareCode, encodeSplitShareCode } from '../exerciseCatalog';
import type { WorkoutPlan, WorkoutSession } from '../types';

const PLANS: WorkoutPlan[] = [
  {
    id: 'p_push',
    name: 'Push Day',
    dayLabel: 'Mon / Thu',
    exercises: [
      { id: 'e1', name: 'Bench Press', muscleGroup: 'Chest', targetSets: 4, targetReps: '8', restSec: 90 },
      { id: 'e2', name: 'Lateral Raises', muscleGroup: 'Shoulders', targetSets: 3, targetReps: '12', restSec: 60 },
    ],
  },
  {
    id: 'p_legs',
    name: 'Leg Day',
    dayLabel: 'Wed / Sat',
    exercises: [
      { id: 'e3', name: 'Barbell Squat', muscleGroup: 'Quads', targetSets: 4, targetReps: '8', restSec: 120 },
    ],
  },
];

const SESSIONS: WorkoutSession[] = [
  {
    id: 's2',
    date: '2026-12-23',
    planName: 'Push Day',
    splitId: 'p_push',
    durationMin: 48,
    totalVolumeKg: 2120,
    exercises: [
      {
        exerciseName: 'Bench Press',
        muscleGroup: 'Chest',
        sets: [
          { weightKg: 40, reps: 10, done: true, type: 'W' },
          { weightKg: 77.5, reps: 8, done: true, type: 'N' },
          { weightKg: 75, reps: 10, done: true, type: 'N' },
        ],
      },
      {
        exerciseName: 'Lateral Raises',
        muscleGroup: 'Shoulders',
        sets: [{ weightKg: 12.5, reps: 12, done: true, type: 'N' }],
      },
    ],
    createdAt: '2026-12-23T08:00:00Z',
  },
  {
    id: 's1',
    date: '2026-12-16',
    planName: 'Push Day',
    splitId: 'p_push',
    durationMin: 45,
    totalVolumeKg: 2000,
    exercises: [
      {
        exerciseName: 'Bench Press',
        muscleGroup: 'Chest',
        sets: [{ weightKg: 75, reps: 8, done: true, type: 'N' }],
      },
    ],
    createdAt: '2026-12-16T08:00:00Z',
  },
];

describe('Habits & Fitness Analytics Engine', () => {
  it('computes Epley estimated 1RM accurately', () => {
    expect(estimate1RM(100, 1)).toBe(100);
    expect(estimate1RM(100, 10)).toBeCloseTo(133.3, 1);
    expect(estimate1RM(0, 10)).toBe(0);
    expect(estimate1RM(80, 0)).toBe(0);
  });

  it('computes progressive overload % vs prior session of same split', () => {
    expect(computeSessionOverloadPct(2120, 'Push Day', [SESSIONS[1]], 'p_push')).toBe(6);
    expect(computeSessionOverloadPct(1800, 'Leg Day', [SESSIONS[1]], 'p_legs')).toBeUndefined();
  });

  it('extracts PRs, last session sets, and 1RM progression history', () => {
    const rec = computeExerciseRecords(SESSIONS);
    const bench = rec.prs.find((p) => p.name === 'Bench Press');
    expect(bench).toBeDefined();
    expect(bench?.weightKg).toBe(77.5);
    expect(rec.lastSummaryMap.get('Bench Press')).toContain('77.5kg×8');
    expect(rec.historyByExercise.get('Bench Press')?.length).toBe(2);
  });

  it('excludes warmup sets from muscle balance working sets', () => {
    const balance = computeMuscleGroupBalance(SESSIONS, PLANS);
    const chest = balance.find((b) => b.muscle === 'Chest');
    // s2 has 2 working sets (excludes W) + s1 has 1 working set = 3
    expect(chest?.sets).toBe(3);
  });

  it('computes muscle recovery status relative to reference date', () => {
    const rec = computeMuscleRecovery(SESSIONS, PLANS, new Date('2026-12-24T12:00:00'));
    const chest = rec.find((r) => r.muscle === 'Chest');
    const quads = rec.find((r) => r.muscle === 'Quads');
    expect(chest?.status).toBe('recovering');
    expect(chest?.daysSince).toBe(1);
    expect(quads?.status).toBe('due');
    expect(quads?.daysSince).toBeNull();
  });

  it('computes body weight analytics, rolling avg, BMI and goal delta', () => {
    const res = computeBodyWeightAnalytics(
      [
        { id: '1', date: '2026-12-10', weightKg: 76 },
        { id: '2', date: '2026-12-23', weightKg: 74 },
      ],
      175,
      72
    );
    expect(res.latestKg).toBe(74);
    expect(res.deltaVsPrev).toBe(-2);
    expect(res.kgToGoal).toBe(2);
    expect(res.bmi).toBe(24.2);
    expect(res.bmiCategory).toBe('Healthy');
    expect(res.points[1].rollingAvg7).toBe(75);
  });

  it('calculates fitness consistency score and weekly active minutes', () => {
    const score = computeFitnessScore({
      habits: [
        {
          id: 'h1',
          name: 'Water',
          color: '#10B981',
          targetPerWeek: 7,
          completedDates: ['2026-12-23', '2026-12-22'],
          createdAt: '2026-12-01T00:00:00Z',
        },
      ],
      sessions: SESSIONS,
      runs: [
        {
          id: 'r1',
          date: '2026-12-23',
          distanceKm: 6,
          durationMin: 32,
          paceMinPerKm: 5.33,
          effort: 'moderate',
          createdAt: '2026-12-23T07:00:00Z',
        },
      ],
      weeklyWorkoutsGoal: 2,
      weeklyRunGoalKm: 12,
      now: new Date('2026-12-24T12:00:00'),
    });
    expect(score.workoutsThisWeek).toBe(1);
    expect(score.activeMinutesThisWeek).toBe(80);
    expect(score.runGoalPct).toBe(50);
    expect(score.score).toBeGreaterThan(0);
    expect(score.score).toBeLessThanOrEqual(100);
  });

  it('computes standard barbell plate breakdown per side', () => {
    const p100 = computePlateBreakdown(100, 20);
    expect(p100.perSideKg).toBe(40);
    expect(p100.platesPerSide).toEqual([
      { kg: 25, count: 1 },
      { kg: 15, count: 1 },
    ]);
    expect(p100.achievedKg).toBe(100);
    expect(p100.remainderPerSideKg).toBe(0);

    const p20 = computePlateBreakdown(20, 20);
    expect(p20.platesPerSide).toEqual([]);
  });

  it('infers and formats weekly schedules and round-trips split share codes', () => {
    const sched = inferDefaultWeeklySchedule(PLANS);
    expect(sched.Mon).toBe('p_push');
    expect(sched.Wed).toBe('p_legs');
    expect(sched.Sun).toBe('rest');
    expect(formatDayLabelFromSchedule('p_push', sched)).toBe('Mon / Thu');

    const code = encodeSplitShareCode(PLANS[0]);
    expect(code.startsWith('ORBIT-SPLIT:')).toBe(true);
    const decoded = decodeSplitShareCode(code);
    expect(decoded?.name).toBe('Push Day');
    expect(decoded?.exercises.length).toBe(2);
    expect(decodeSplitShareCode('invalid')).toBeNull();
  });
});
