import { describe, expect, it } from 'vitest';
import {
  buildSuggestedSchedule,
  computeGoalPlanVsAchieved,
  deviseFitnessPlan,
} from '../goalPlanEngine';
import { mergeAndValidateAiPlan } from '../aiPlanGenerator';
import type { HabitsDatabase, WorkoutPlan } from '../types';

const PLANS: WorkoutPlan[] = [
  { id: 'p_push', name: 'Push Day', dayLabel: 'Mon / Thu', exercises: [] },
  { id: 'p_pull', name: 'Pull Day', dayLabel: 'Tue / Fri', exercises: [] },
  { id: 'p_legs', name: 'Leg Day', dayLabel: 'Wed / Sat', exercises: [] },
];

describe('Goal -> Editable Plan -> Goals vs Plan vs Achieved Engine', () => {
  it('devises a safe fat loss plan with calorie deficit, protein, and projected target date', () => {
    const res = deviseFitnessPlan({
      goalType: 'fat_loss',
      currentWeightKg: 82,
      goalWeightKg: 74,
      heightCm: 176,
      age: 30,
      sex: 'male',
      activityLevel: 'moderate',
      availablePlans: PLANS,
      now: new Date('2026-12-24T12:00:00'),
    });

    expect(res.estimatedTdee).toBeGreaterThan(2200);
    expect(res.plan.dailyCaloriesKcal).toBeLessThan(res.estimatedTdee);
    expect(res.plan.dailyCaloriesKcal).toBeGreaterThanOrEqual(1500);
    expect(res.plan.weeklyKgDelta).toBeLessThan(0);
    expect(res.plan.dailyProteinG).toBe(164); // 82 * 2.0
    expect(res.plan.targetDate).toBeDefined();
    expect(res.plan.weeklyWorkouts).toBe(4);
    expect(res.plan.suggestedSchedule?.Mon).toBe('p_push');
    expect(res.plan.suggestedSchedule?.Tue).toBe('p_pull');
    expect(res.plan.suggestedSchedule?.Wed).toBe('rest');
  });

  it('caps aggressive target dates safely with a warning and respects female calorie floor', () => {
    const res = deviseFitnessPlan({
      goalType: 'fat_loss',
      currentWeightKg: 60,
      goalWeightKg: 50,
      heightCm: 162,
      age: 26,
      sex: 'female',
      activityLevel: 'sedentary',
      targetDate: '2027-01-14', // 3 weeks for 10kg -> unsafe!
      availablePlans: PLANS,
      now: new Date('2026-12-24T12:00:00'),
    });

    expect(res.warning).toBeDefined();
    expect(res.plan.weeklyKgDelta).toBe(-0.9);
    expect(res.plan.dailyCaloriesKcal).toBeGreaterThanOrEqual(1250);
  });

  it('devises distinct targets for muscle gain and endurance goals', () => {
    const bulk = deviseFitnessPlan({
      goalType: 'muscle_gain',
      currentWeightKg: 70,
      goalWeightKg: 75,
      availablePlans: PLANS,
    });
    const endurance = deviseFitnessPlan({
      goalType: 'endurance',
      currentWeightKg: 70,
      availablePlans: PLANS,
    });
    expect(bulk.plan.weeklyKgDelta).toBeGreaterThan(0);
    expect(endurance.plan.weeklyRunKm).toBeGreaterThan(bulk.plan.weeklyRunKm);
    expect(bulk.plan.weeklyWorkouts).toBeGreaterThan(endurance.plan.weeklyWorkouts);
  });

  it('builds balanced Mon-Sun split schedule from existing workout plans', () => {
    const s4 = buildSuggestedSchedule(PLANS, 4);
    const active = Object.values(s4).filter((v) => v && v !== 'rest');
    expect(active.length).toBe(4);
    expect(s4.Sun).toBe('rest');
  });

  it('compares Goals vs Plan vs Achieved including weight trajectory & daily check-ins', () => {
    const db: HabitsDatabase = {
      version: 2,
      habits: [
        {
          id: 'h1',
          name: 'Creatine',
          color: '#10B981',
          targetPerWeek: 7,
          completedDates: ['2026-12-24', '2026-12-23', '2026-12-22'],
          createdAt: '2026-12-01T00:00:00Z',
        },
      ],
      workoutPlans: PLANS,
      workoutSessions: [
        {
          id: 's1',
          date: '2026-12-23',
          planName: 'Push Day',
          durationMin: 50,
          totalVolumeKg: 4800,
          exercises: [],
          createdAt: '2026-12-23T08:00:00Z',
        },
      ],
      bodyWeights: [
        { id: 'bw1', date: '2026-12-10', weightKg: 80 },
        { id: 'bw2', date: '2026-12-24', weightKg: 78.6 },
      ],
      runs: [
        {
          id: 'r1',
          date: '2026-12-23',
          distanceKm: 6,
          durationMin: 34,
          paceMinPerKm: 5.66,
          effort: 'moderate',
          createdAt: '2026-12-23T07:00:00Z',
        },
      ],
      monthlyRunGoalKm: 60,
      dailyWellness: {
        '2026-12-24': { steps: 9500, proteinG: 145, waterL: 3.1, caloriesKcal: 2050 },
      },
      bodyStats: {
        goalWeightKg: 74,
        plan: {
          goalType: 'fat_loss',
          targetDate: '2027-02-20',
          weeklyWorkouts: 4,
          weeklyRunKm: 12,
          monthlyRunKm: 50,
          weeklyActiveMin: 180,
          weeklyVolumeKg: 12000,
          dailySteps: 10000,
          dailyCaloriesKcal: 2000,
          dailyProteinG: 150,
          dailyWaterL: 3.2,
          weeklyKgDelta: -0.5,
          startWeightKg: 80,
          startDate: '2026-12-10',
          splitBlueprint: '4d PPL + Cardio',
          suggestedSchedule: buildSuggestedSchedule(PLANS, 4),
          updatedAt: '2026-12-10T00:00:00Z',
        },
      },
      updatedAt: '2026-12-24T00:00:00Z',
    };

    const report = computeGoalPlanVsAchieved(db, {
      now: new Date('2026-12-24T12:00:00'),
      currentWeeklySchedule: { Mon: 'p_push', Tue: 'rest', Wed: 'rest', Thu: 'rest', Fri: 'rest', Sat: 'rest', Sun: 'rest' },
    });

    expect(report.hasPlan).toBe(true);
    expect(report.expectedWeightToday).toBe(79); // 80 - 0.5 * 2 wks
    expect(report.weightVsPlanKg).toBe(-0.4); // 78.6 vs 79.0 -> ahead!
    expect(report.scheduleDiffers).toBe(true);
    expect(report.trajectory.length).toBeGreaterThanOrEqual(4);
    expect(report.rows.find((r) => r.id === 'workouts')?.achievedValue).toBe(1);
    expect(report.rows.find((r) => r.id === 'steps')?.achievedValue).toBe(9500);
    expect(report.rows.find((r) => r.id === 'calories')?.status).toBe('ahead');
    expect(report.nudges.length).toBeGreaterThan(0);
  });

  it('validates & clamps AI-generated JSON plans safely against bad LLM output', () => {
    const fencedJson = '```json\n{"weeklyWorkouts":9,"weeklyRunKm":14,"dailyCaloriesKcal":800,"dailyProteinG":155,"dailyWaterL":3.3,"weeklyKgDelta":-0.45,"splitBlueprint":"AI Knee-Friendly PPL","notes":"Swap lunges for step-ups","rationale":"Tailored for vegetarian knee recovery","suggestedSchedule":{"Mon":"p_push","Tue":"invalid_id","Wed":"rest","Thu":"p_pull","Fri":"p_legs","Sat":"rest","Sun":"rest"}}\n```';
    const res = mergeAndValidateAiPlan(
      fencedJson,
      {
        goalType: 'fat_loss',
        currentWeightKg: 78,
        goalWeightKg: 72,
        sex: 'male',
        availablePlans: PLANS,
      },
      'Gemini'
    );
    expect(res.plan.weeklyWorkouts).toBe(7); // clamped from 9
    expect(res.plan.dailyCaloriesKcal).toBe(1500); // safe male floor
    expect(res.plan.splitBlueprint).toBe('AI Knee-Friendly PPL');
    expect(res.plan.suggestedSchedule?.Mon).toBe('p_push');
    expect(res.plan.suggestedSchedule?.Tue).not.toBe('invalid_id');
    expect(res.rationale).toContain('Gemini');
    expect(() =>
      mergeAndValidateAiPlan(
        'not json at all',
        { goalType: 'fat_loss', availablePlans: PLANS },
        'Local AI'
      )
    ).toThrow(/valid plan format/i);
  });
});
