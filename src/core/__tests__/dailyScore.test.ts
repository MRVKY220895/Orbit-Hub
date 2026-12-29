import { describe, expect, it } from 'vitest';
import { computeDailyScore } from '../dailyScore';

describe('computeDailyScore', () => {
  it('weights Plan, Habits, and Body equally when all pillars are active', () => {
    const res = computeDailyScore({
      dueTasksDone: 2,
      dueTasksTotal: 4, // 50%
      habitsDone: 3,
      habitsTotal: 3, // 100%
      workoutDone: true,
      dietLogged: true, // 100%
    });
    expect(res.activePillars).toBe(3);
    expect(res.score).toBe(83); // round((50+100+100)/3)
  });

  it('auto-rebalances when no tasks or habits exist', () => {
    const res = computeDailyScore({
      dueTasksDone: 0,
      dueTasksTotal: 0,
      habitsDone: 0,
      habitsTotal: 0,
      workoutDone: true,
      dietLogged: false,
    });
    expect(res.activePillars).toBe(1);
    expect(res.score).toBe(60);
  });

  it('respects disabled micro-apps cleanly', () => {
    const res = computeDailyScore({
      dueTasksDone: 0,
      dueTasksTotal: 5,
      habitsDone: 0,
      habitsTotal: 4,
      workoutDone: false,
      dietLogged: false,
      enabledApps: { tasks: false, habits: false },
    });
    expect(res.activePillars).toBe(0);
    expect(res.score).toBe(0);
  });
});
