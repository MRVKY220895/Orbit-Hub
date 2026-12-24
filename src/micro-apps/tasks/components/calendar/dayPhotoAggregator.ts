import type { CalTrackFoodItem, HabitsDatabase, WorkoutSession } from '../../../habits/types';
import type { CalendarReminder } from '../../types';

export type CalendarLayerId = 'shashti' | 'birthday' | 'diet' | 'workout';

export interface CalendarLayerState {
  shashti: boolean;
  birthday: boolean;
  diet: boolean;
  workout: boolean;
}

export const DEFAULT_CALENDAR_LAYERS: CalendarLayerState = {
  shashti: true,
  birthday: true,
  diet: true,
  workout: true,
};

export interface SavedCalendarViewPrefs extends CalendarLayerState {
  events: boolean;
}

export const CALENDAR_VIEW_STORAGE_KEY = 'orbitCalendarLayers_v1';

export const DEFAULT_SAVED_CALENDAR_VIEW: SavedCalendarViewPrefs = {
  ...DEFAULT_CALENDAR_LAYERS,
  events: true,
};

/** Loads persisted Calendar layer filter toggles safely (defaults to all visible). */
export function loadSavedCalendarView(): SavedCalendarViewPrefs {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(CALENDAR_VIEW_STORAGE_KEY) : null;
    if (!raw) return { ...DEFAULT_SAVED_CALENDAR_VIEW };
    const parsed = JSON.parse(raw) as Partial<SavedCalendarViewPrefs>;
    return {
      shashti: typeof parsed.shashti === 'boolean' ? parsed.shashti : true,
      birthday: typeof parsed.birthday === 'boolean' ? parsed.birthday : true,
      diet: typeof parsed.diet === 'boolean' ? parsed.diet : true,
      workout: typeof parsed.workout === 'boolean' ? parsed.workout : true,
      events: typeof parsed.events === 'boolean' ? parsed.events : true,
    };
  } catch {
    return { ...DEFAULT_SAVED_CALENDAR_VIEW };
  }
}

/** Saves Calendar layer filter toggles locally and notifies Orbit Cloud pref sync. */
export function saveCalendarView(prefs: SavedCalendarViewPrefs): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CALENDAR_VIEW_STORAGE_KEY, JSON.stringify(prefs));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('orbit-pref-updated', { detail: { key: CALENDAR_VIEW_STORAGE_KEY } }));
    }
  } catch {
    // ignore storage quota errors
  }
}

export interface DayPhotoSlot {
  id: 'morning' | 'lunch' | 'diet' | 'workout';
  label: string;
  subtitle: string;
  photoUrl?: string;
  badgeText?: string;
  accent: 'sky' | 'emerald' | 'amber' | 'fuchsia' | 'pink';
  detailTitle?: string;
  detailLines: string[];
  uploadTarget?: 'Breakfast' | 'Lunch' | 'Dinner' | 'occasion';
  sourceKind: 'diet' | 'workout' | 'occasion' | 'empty';
}

export interface DayVisualQuadrant {
  dateKey: string;
  morning: DayPhotoSlot;
  lunch: DayPhotoSlot;
  diet: DayPhotoSlot;
  workout: DayPhotoSlot;
  totalKcal: number;
  totalProteinG: number;
  waterMl: number;
  cellThumbs: Array<{ url: string; label: string; kind: 'shashti' | 'birthday' | 'diet' | 'workout' | 'custom' }>;
  hasShashti: boolean;
  hasBirthday: boolean;
  hasWorkout: boolean;
  hasDiet: boolean;
}

export function isShashtiReminder(rem: CalendarReminder): boolean {
  return /shashti|sashti|sasti|murugan|skanda/i.test(`${rem.title} ${rem.notes || ''}`);
}

export function isBirthdayReminder(rem: CalendarReminder): boolean {
  return rem.category === 'birthday' || rem.icon === 'birthday' || /\bbirthday\b/i.test(rem.title);
}

/** Filters calendar reminders cleanly according to active layer toggles */
export function filterReminderByLayers(
  rem: CalendarReminder,
  layers: CalendarLayerState
): boolean {
  if (isShashtiReminder(rem) && !layers.shashti) return false;
  if (isBirthdayReminder(rem) && !layers.birthday) return false;
  if ((rem.sourceType === 'gym' || rem.id.startsWith('rem_gym_')) && !layers.workout) return false;
  return true;
}

function summarizeMeals(items: CalTrackFoodItem[]): {
  kcal: number;
  proteinG: number;
  photoUrl?: string;
  primaryName: string;
  lines: string[];
} {
  let kcal = 0;
  let proteinG = 0;
  let photoUrl: string | undefined;
  const lines: string[] = [];
  for (const it of items) {
    const m = it.qty > 0 ? it.qty : 1;
    const ik = Math.round(it.kcal * m);
    const ip = Math.round(it.proteinG * m);
    kcal += ik;
    proteinG += ip;
    if (!photoUrl && it.photoDataUrl) photoUrl = it.photoDataUrl;
    lines.push(`${it.name}${m !== 1 ? ` (${m}×)` : ''} · ${ik} kcal · ${ip}g P`);
  }
  return {
    kcal,
    proteinG,
    photoUrl,
    primaryName: items[0]?.name || '',
    lines,
  };
}

/**
 * Aggregates Morning, Lunch, Diet (Dinner/Snack), Workout, Shashti & Birthday photos
 * for a single calendar date from the live HabitsDatabase + Calendar reminders/artwork.
 * Zero duplicated image storage — reads directly from source records.
 */
export function buildDayVisualQuadrant(opts: {
  dateKey: string;
  dayReminders: CalendarReminder[];
  dateImage?: string;
  habitsDb?: Pick<HabitsDatabase, 'calTrackLogs' | 'calTrackWaterCups' | 'workoutSessions'> | null;
  layers: CalendarLayerState;
}): DayVisualQuadrant {
  const { dateKey, dayReminders, dateImage, habitsDb, layers } = opts;
  const allMeals = (habitsDb?.calTrackLogs || []).filter((x) => x.date === dateKey);
  const breakfastItems = allMeals.filter((x) => x.meal === 'Breakfast');
  const lunchItems = allMeals.filter((x) => x.meal === 'Lunch');
  const dinnerItems = allMeals.filter((x) => x.meal === 'Dinner');
  const snackItems = allMeals.filter((x) => x.meal === 'Snack');
  const dietTailItems = [...dinnerItems, ...snackItems];
  const sessions: WorkoutSession[] = (habitsDb?.workoutSessions || []).filter(
    (s) => s.date === dateKey
  );
  const waterMl = (habitsDb?.calTrackWaterCups?.[dateKey] || 0) * 250;

  const shashtiRems = dayReminders.filter(isShashtiReminder);
  const birthdayRems = dayReminders.filter(isBirthdayReminder);
  const hasShashti = shashtiRems.length > 0;
  const hasBirthday = birthdayRems.length > 0;
  const hasWorkout = sessions.length > 0;
  const hasDiet = allMeals.length > 0;

  const bfSum = summarizeMeals(breakfastItems);
  const lnSum = summarizeMeals(lunchItems);
  const dnSum = summarizeMeals(dietTailItems);
  const totalKcal = bfSum.kcal + lnSum.kcal + dnSum.kcal;
  const totalProteinG = bfSum.proteinG + lnSum.proteinG + dnSum.proteinG;

  const occasionIsShashti = hasShashti;
  const occasionIsBirthday = hasBirthday;
  const showDatePhotoAsOccasion = Boolean(
    dateImage &&
      ((!occasionIsShashti && !occasionIsBirthday) ||
        (occasionIsShashti && layers.shashti) ||
        (occasionIsBirthday && layers.birthday))
  );

  // Q1: Morning (Breakfast photo, or Shashti/Birthday art if Morning has no food photo & layer active)
  const morningPhoto =
    (layers.diet ? bfSum.photoUrl : undefined) ||
    (!bfSum.photoUrl && showDatePhotoAsOccasion && occasionIsShashti ? dateImage : undefined);
  const morning: DayPhotoSlot = {
    id: 'morning',
    label: 'Morning',
    subtitle:
      layers.diet && breakfastItems.length > 0
        ? bfSum.primaryName
        : occasionIsShashti && layers.shashti
        ? shashtiRems[0].title
        : 'Add breakfast',
    photoUrl: morningPhoto,
    badgeText:
      layers.diet && bfSum.kcal > 0
        ? `${bfSum.kcal} kcal`
        : occasionIsShashti && layers.shashti
        ? 'Shashti'
        : undefined,
    accent: occasionIsShashti && !bfSum.photoUrl ? 'fuchsia' : 'sky',
    detailTitle:
      breakfastItems.length > 0
        ? `Morning · ${bfSum.kcal} kcal (${bfSum.proteinG}g P)`
        : shashtiRems[0]?.title || 'Morning',
    detailLines:
      breakfastItems.length > 0
        ? bfSum.lines
        : shashtiRems.map((r) => `${r.title}${r.notes ? ` — ${r.notes}` : ''}`),
    uploadTarget: 'Breakfast',
    sourceKind: bfSum.photoUrl && layers.diet ? 'diet' : morningPhoto ? 'occasion' : 'empty',
  };

  // Q2: Lunch
  const lunch: DayPhotoSlot = {
    id: 'lunch',
    label: 'Lunch',
    subtitle: layers.diet && lunchItems.length > 0 ? lnSum.primaryName : 'Add lunch',
    photoUrl: layers.diet ? lnSum.photoUrl : undefined,
    badgeText: layers.diet && lnSum.kcal > 0 ? `${lnSum.kcal} kcal` : undefined,
    accent: 'emerald',
    detailTitle: `Lunch · ${lnSum.kcal} kcal (${lnSum.proteinG}g P)`,
    detailLines: lnSum.lines,
    uploadTarget: 'Lunch',
    sourceKind: lnSum.photoUrl && layers.diet ? 'diet' : 'empty',
  };

  // Q3: Diet / Dinner & Snacks (shows Dinner/Snack photo + Dinner/Snack kcal; total day kcal lives in card header)
  const diet: DayPhotoSlot = {
    id: 'diet',
    label: 'Diet / Dinner',
    subtitle:
      layers.diet && dietTailItems.length > 0
        ? dnSum.primaryName
        : 'Add dinner / snack',
    photoUrl: layers.diet ? dnSum.photoUrl : undefined,
    badgeText:
      layers.diet && dnSum.kcal > 0
        ? `${dnSum.kcal} kcal`
        : waterMl > 0
        ? `${(waterMl / 1000).toFixed(1)}L`
        : undefined,
    accent: 'amber',
    detailTitle: `Diet Summary · ${totalKcal} kcal · ${totalProteinG}g P`,
    detailLines: [
      ...(waterMl > 0 ? [`Water: ${(waterMl / 1000).toFixed(2)} L`] : []),
      ...dnSum.lines,
    ],
    uploadTarget: 'Dinner',
    sourceKind: dnSum.photoUrl && layers.diet ? 'diet' : 'empty',
  };

  // Q4: Workout / Occasion (Gym photo wins if toggled ON; else Birthday/Shashti/Custom date photo)
  const workoutWithPhoto = sessions.find((s) => Boolean(s.photoDataUrl));
  const primarySession = sessions[0];
  const workoutPhoto =
    (layers.workout ? workoutWithPhoto?.photoDataUrl : undefined) ||
    (showDatePhotoAsOccasion ? dateImage : undefined);

  const workoutLabel =
    layers.workout && primarySession
      ? 'Workout'
      : occasionIsBirthday && layers.birthday
      ? 'Birthday'
      : occasionIsShashti && layers.shashti
      ? 'Shashti'
      : 'Workout / Event';

  const workoutSubtitle =
    layers.workout && primarySession
      ? primarySession.planName
      : occasionIsBirthday && layers.birthday
      ? birthdayRems[0].title
      : occasionIsShashti && layers.shashti
      ? shashtiRems[0].title
      : 'Add gym / event photo';

  const workoutBadge =
    layers.workout && primarySession
      ? `${primarySession.durationMin}m`
      : occasionIsBirthday && layers.birthday
      ? 'Birthday'
      : occasionIsShashti && layers.shashti
      ? 'Vel'
      : undefined;

  const workout: DayPhotoSlot = {
    id: 'workout',
    label: workoutLabel,
    subtitle: workoutSubtitle,
    photoUrl: workoutPhoto,
    badgeText: workoutBadge,
    accent:
      layers.workout && primarySession
        ? 'emerald'
        : occasionIsBirthday && layers.birthday
        ? 'pink'
        : 'fuchsia',
    detailTitle:
      layers.workout && primarySession
        ? `${primarySession.planName} (${primarySession.durationMin} min)`
        : birthdayRems[0]?.title || shashtiRems[0]?.title || 'Occasion / Workout',
    detailLines: [
      ...sessions.map(
        (s) => `${s.planName} · ${s.durationMin} min · ${Math.round(s.totalVolumeKg).toLocaleString()} kg vol`
      ),
      ...(layers.birthday ? birthdayRems.map((r) => `Birthday: ${r.title}`) : []),
      ...(layers.shashti ? shashtiRems.map((r) => `Shashti: ${r.title}`) : []),
    ],
    uploadTarget: 'occasion',
    sourceKind:
      layers.workout && workoutWithPhoto?.photoDataUrl
        ? 'workout'
        : workoutPhoto
        ? 'occasion'
        : 'empty',
  };

  // Deduplicated thumbnails for the Calendar month grid cell (renders 2×2 when 2+)
  const seenUrls = new Set<string>();
  const cellThumbs: DayVisualQuadrant['cellThumbs'] = [];
  const pushThumb = (
    url: string | undefined,
    label: string,
    kind: DayVisualQuadrant['cellThumbs'][number]['kind']
  ) => {
    if (!url || seenUrls.has(url) || cellThumbs.length >= 4) return;
    seenUrls.add(url);
    cellThumbs.push({ url, label, kind });
  };

  if (showDatePhotoAsOccasion && dateImage) {
    pushThumb(
      dateImage,
      occasionIsShashti ? 'Shashti' : occasionIsBirthday ? 'Birthday' : 'Photo',
      occasionIsShashti ? 'shashti' : occasionIsBirthday ? 'birthday' : 'custom'
    );
  }
  if (layers.diet) {
    pushThumb(bfSum.photoUrl, 'Morning', 'diet');
    pushThumb(lnSum.photoUrl, 'Lunch', 'diet');
    pushThumb(dnSum.photoUrl, 'Dinner', 'diet');
  }
  if (layers.workout && workoutWithPhoto?.photoDataUrl) {
    pushThumb(workoutWithPhoto.photoDataUrl, 'Workout', 'workout');
  }

  return {
    dateKey,
    morning,
    lunch,
    diet,
    workout,
    totalKcal,
    totalProteinG,
    waterMl,
    cellThumbs,
    hasShashti,
    hasBirthday,
    hasWorkout,
    hasDiet,
  };
}
