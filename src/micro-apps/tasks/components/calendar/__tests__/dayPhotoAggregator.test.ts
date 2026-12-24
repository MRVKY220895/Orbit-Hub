import { describe, expect, it } from 'vitest';
import {
  CALENDAR_VIEW_STORAGE_KEY,
  DEFAULT_CALENDAR_LAYERS,
  DEFAULT_SAVED_CALENDAR_VIEW,
  buildDayVisualQuadrant,
  filterReminderByLayers,
  isBirthdayReminder,
  isShashtiReminder,
  loadSavedCalendarView,
  saveCalendarView,
} from '../dayPhotoAggregator';
import type { CalendarReminder } from '../../../types';
import type { HabitsDatabase } from '../../../../habits/types';

const SHASHTI_REM: CalendarReminder = {
  id: 'rem_shashti_1',
  title: 'Valarpirai Shashti (Murugan)',
  date: '2026-12-24',
  repeat: 'none',
  category: 'festival',
  icon: 'festival',
  sourceType: 'festival',
  done: false,
  createdAt: '2026-12-01T00:00:00Z',
};

const BIRTHDAY_REM: CalendarReminder = {
  id: 'rem_bday_1',
  title: 'Karthik Birthday',
  date: '2026-12-24',
  repeat: 'yearly',
  category: 'birthday',
  icon: 'birthday',
  done: false,
  createdAt: '2026-12-01T00:00:00Z',
};

const MOCK_HABITS: Pick<HabitsDatabase, 'calTrackLogs' | 'calTrackWaterCups' | 'workoutSessions'> = {
  calTrackLogs: [
    {
      id: 'm1',
      date: '2026-12-24',
      meal: 'Breakfast',
      name: 'Idli with Sambar',
      qty: 2,
      kcal: 200,
      proteinG: 8,
      carbsG: 35,
      fatG: 3,
      fiberG: 4,
      photoDataUrl: 'data:image/webp;base64,BF',
      createdAt: '2026-12-24T08:00:00Z',
    },
    {
      id: 'm2',
      date: '2026-12-24',
      meal: 'Lunch',
      name: 'Chicken Rice Bowl',
      qty: 1,
      kcal: 620,
      proteinG: 48,
      carbsG: 64,
      fatG: 16,
      fiberG: 7,
      photoDataUrl: 'data:image/webp;base64,LN',
      createdAt: '2026-12-24T13:00:00Z',
    },
    {
      id: 'm3',
      date: '2026-12-24',
      meal: 'Dinner',
      name: 'Fish Curry & Rice',
      qty: 1,
      kcal: 560,
      proteinG: 41,
      carbsG: 54,
      fatG: 18,
      fiberG: 6,
      photoDataUrl: 'data:image/webp;base64,DN',
      createdAt: '2026-12-24T20:00:00Z',
    },
  ],
  calTrackWaterCups: { '2026-12-24': 8 },
  workoutSessions: [
    {
      id: 'ws1',
      date: '2026-12-24',
      planName: 'Push Day',
      durationMin: 50,
      totalVolumeKg: 6200,
      exercises: [],
      photoDataUrl: 'data:image/webp;base64,GYM',
      createdAt: '2026-12-24T07:00:00Z',
    },
  ],
};

describe('Calendar Day Photo Quadrant & Layer Filters', () => {
  it('identifies Shashti and Birthday reminders and filters cleanly via toggles', () => {
    expect(isShashtiReminder(SHASHTI_REM)).toBe(true);
    expect(isBirthdayReminder(BIRTHDAY_REM)).toBe(true);

    expect(filterReminderByLayers(SHASHTI_REM, { ...DEFAULT_CALENDAR_LAYERS, shashti: false })).toBe(false);
    expect(filterReminderByLayers(BIRTHDAY_REM, { ...DEFAULT_CALENDAR_LAYERS, shashti: false })).toBe(true);
    expect(filterReminderByLayers(BIRTHDAY_REM, { ...DEFAULT_CALENDAR_LAYERS, birthday: false })).toBe(false);
  });

  it('aggregates Morning, Lunch, Diet/Dinner & Workout photos into 4-tile quadrant and respects toggles', () => {
    const qAll = buildDayVisualQuadrant({
      dateKey: '2026-12-24',
      dayReminders: [SHASHTI_REM, BIRTHDAY_REM],
      dateImage: 'data:image/svg+xml;utf8,VEL',
      habitsDb: MOCK_HABITS,
      layers: DEFAULT_CALENDAR_LAYERS,
    });
    expect(qAll.morning.photoUrl).toBe('data:image/webp;base64,BF');
    expect(qAll.lunch.photoUrl).toBe('data:image/webp;base64,LN');
    expect(qAll.diet.photoUrl).toBe('data:image/webp;base64,DN');
    expect(qAll.workout.photoUrl).toBe('data:image/webp;base64,GYM');
    expect(qAll.totalKcal).toBe(400 + 620 + 560);
    expect(qAll.cellThumbs).toHaveLength(4);

    // Turning off Diet & Workout hides those photos immediately
    const qFiltered = buildDayVisualQuadrant({
      dateKey: '2026-12-24',
      dayReminders: [SHASHTI_REM],
      dateImage: 'data:image/svg+xml;utf8,VEL',
      habitsDb: MOCK_HABITS,
      layers: { shashti: true, birthday: false, diet: false, workout: false },
    });
    expect(qFiltered.lunch.photoUrl).toBeUndefined();
    expect(qFiltered.workout.sourceKind).toBe('occasion');
    expect(qFiltered.cellThumbs.map((t) => t.kind)).toEqual(['shashti']);
  });

  it('persists and restores calendar layer filter preferences via localStorage', () => {
    const store = new Map<string, string>();
    const prevLS = (globalThis as { localStorage?: Storage }).localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k),
        clear: () => store.clear(),
        key: () => null,
        length: 0,
      },
    });
    try {
      expect(loadSavedCalendarView()).toEqual(DEFAULT_SAVED_CALENDAR_VIEW);
      saveCalendarView({
        shashti: false,
        birthday: true,
        diet: false,
        workout: true,
        events: false,
      });
      expect(store.has(CALENDAR_VIEW_STORAGE_KEY)).toBe(true);
      expect(loadSavedCalendarView()).toEqual({
        shashti: false,
        birthday: true,
        diet: false,
        workout: true,
        events: false,
      });
      store.set(CALENDAR_VIEW_STORAGE_KEY, '{bad-json');
      expect(loadSavedCalendarView()).toEqual(DEFAULT_SAVED_CALENDAR_VIEW);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: prevLS });
    }
  });
});
