import { loadMicroAppData, saveMicroAppData } from '../../core/db';
import { loadTasksDB, saveTasksDB } from '../tasks/store';
import type { CalendarReminder } from '../tasks/types';
import type { HabitsDatabase, WorkoutPlan } from './types';

export const HABITS_APP_ID = 'habits';

const STARTER_PLANS: WorkoutPlan[] = [
  {
    id: 'plan_push',
    name: 'Push Day (Chest / Shoulders / Triceps)',
    dayLabel: 'Mon / Thu',
    exercises: [
      { id: 'ex_1', name: 'Bench Press', muscleGroup: 'Chest', targetSets: 4, targetReps: '8-10', restSec: 90 },
      { id: 'ex_2', name: 'Incline Dumbbell Press', muscleGroup: 'Chest', targetSets: 3, targetReps: '10-12', restSec: 75 },
      { id: 'ex_3', name: 'Overhead Shoulder Press', muscleGroup: 'Shoulders', targetSets: 3, targetReps: '8-10', restSec: 90 },
      { id: 'ex_4', name: 'Lateral Raises', muscleGroup: 'Shoulders', targetSets: 3, targetReps: '12-15', restSec: 60 },
      { id: 'ex_5', name: 'Tricep Rope Pushdown', muscleGroup: 'Triceps', targetSets: 3, targetReps: '12-15', restSec: 60 },
    ],
  },
  {
    id: 'plan_pull',
    name: 'Pull Day (Back / Biceps)',
    dayLabel: 'Tue / Fri',
    exercises: [
      { id: 'ex_6', name: 'Lat Pulldown / Pull-Ups', muscleGroup: 'Back', targetSets: 4, targetReps: '8-12', restSec: 90 },
      { id: 'ex_7', name: 'Seated Cable Row', muscleGroup: 'Back', targetSets: 3, targetReps: '10-12', restSec: 75 },
      { id: 'ex_8', name: 'Face Pulls', muscleGroup: 'Rear Delts', targetSets: 3, targetReps: '15', restSec: 60 },
      { id: 'ex_9', name: 'Dumbbell Bicep Curls', muscleGroup: 'Biceps', targetSets: 3, targetReps: '10-12', restSec: 60 },
    ],
  },
  {
    id: 'plan_legs',
    name: 'Leg Day (Quads / Hamstrings / Core)',
    dayLabel: 'Wed / Sat',
    exercises: [
      { id: 'ex_10', name: 'Barbell / Goblet Squats', muscleGroup: 'Quads', targetSets: 4, targetReps: '8-10', restSec: 120 },
      { id: 'ex_11', name: 'Romanian Deadlift', muscleGroup: 'Hamstrings', targetSets: 3, targetReps: '10', restSec: 90 },
      { id: 'ex_12', name: 'Walking Lunges', muscleGroup: 'Legs', targetSets: 3, targetReps: '12/leg', restSec: 75 },
      { id: 'ex_13', name: 'Plank Hold', muscleGroup: 'Core', targetSets: 3, targetReps: '60s', restSec: 60 },
    ],
  },
];

export function createEmptyHabitsDB(): HabitsDatabase {
  return {
    version: 1,
    habits: [],
    workoutPlans: STARTER_PLANS,
    workoutSessions: [],
    bodyWeights: [],
    runs: [],
    monthlyRunGoalKm: 50,
    updatedAt: new Date().toISOString(),
  };
}

export async function loadHabitsDB(profileId: string): Promise<HabitsDatabase> {
  const existing = await loadMicroAppData<HabitsDatabase>(profileId, HABITS_APP_ID);
  if (existing && Array.isArray(existing.habits)) {
    return {
      ...createEmptyHabitsDB(),
      ...existing,
    };
  }
  const clean = createEmptyHabitsDB();
  await saveMicroAppData(profileId, HABITS_APP_ID, clean);
  return clean;
}

export async function saveHabitsDB(profileId: string, db: HabitsDatabase): Promise<HabitsDatabase> {
  const next: HabitsDatabase = {
    ...db,
    updatedAt: new Date().toISOString(),
  };
  await saveMicroAppData(profileId, HABITS_APP_ID, next);
  return next;
}

export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function computeStreak(completedDates: string[]): number {
  const set = new Set(completedDates);
  let streak = 0;
  const cursor = new Date();
  // Allow streak to count from today or yesterday if today not yet checked
  if (!set.has(toDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (set.has(toDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function formatPace(minPerKm: number): string {
  if (!Number.isFinite(minPerKm) || minPerKm <= 0) return '--:--';
  const mins = Math.floor(minPerKm);
  const secs = Math.round((minPerKm - mins) * 60);
  return `${mins}:${String(secs === 60 ? 0 : secs).padStart(2, '0')} /km`;
}

const WEEKDAY_MAP: Array<{ keys: string[]; dow: number; label: string }> = [
  { keys: ['sun'], dow: 0, label: 'Sun' },
  { keys: ['mon'], dow: 1, label: 'Mon' },
  { keys: ['tue'], dow: 2, label: 'Tue' },
  { keys: ['wed'], dow: 3, label: 'Wed' },
  { keys: ['thu'], dow: 4, label: 'Thu' },
  { keys: ['fri'], dow: 5, label: 'Fri' },
  { keys: ['sat'], dow: 6, label: 'Sat' },
];

function nextDateForWeekday(dow: number): string {
  const d = new Date();
  const diff = (dow - d.getDay() + 7) % 7;
  d.setDate(d.getDate() + diff);
  return toDateKey(d);
}

/**
 * Syncs a Gym Workout Split's scheduled weekdays (e.g. "Mon / Thu") to Life Desk -> Calendar & Reminders
 * with a Dumbbell icon. Pass plan=null & deletedPlanId to remove its reminders on delete.
 */
export async function syncGymSplitToCalendar(
  profileId: string,
  plan: WorkoutPlan | null,
  deletedPlanId?: string
): Promise<void> {
  const targetId = plan ? plan.id : deletedPlanId;
  if (!targetId) return;
  const tasksDb = await loadTasksDB(profileId);
  const prefix = `rem_gym_${targetId}_`;
  const kept = (tasksDb.reminders || []).filter((r) => !r.id.startsWith(prefix));

  if (!plan) {
    await saveTasksDB(profileId, { ...tasksDb, reminders: kept });
    return;
  }

  const lower = (plan.dayLabel || '').toLowerCase();
  const matchedDays = WEEKDAY_MAP.filter((w) => w.keys.some((k) => lower.includes(k)));
  const newRems: CalendarReminder[] = matchedDays.map((w) => ({
    id: `${prefix}${w.dow}`,
    title: `Gym: ${plan.name}`,
    date: nextDateForWeekday(w.dow),
    time: '07:00',
    repeat: 'weekly',
    category: 'health',
    icon: 'dumbbell',
    sourceType: 'gym',
    sourceId: plan.id,
    notes: `${plan.exercises.length} planned exercises (${plan.dayLabel})`,
    done: false,
    completedDates: [],
    createdAt: new Date().toISOString(),
  }));

  await saveTasksDB(profileId, {
    ...tasksDb,
    reminders: [...newRems, ...kept],
  });
}
