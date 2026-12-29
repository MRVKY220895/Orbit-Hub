export type SetType = 'W' | 'N' | 'D' | 'F';

export type WeekdayShort = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export interface CatalogExercise {
  id: string;
  name: string;
  force: string;
  level: string;
  mechanic: string;
  equipment: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  category: string;
  instructions: string[];
}

export interface HabitItem {
  id: string;
  name: string;
  color: string;
  targetPerWeek: number;
  /** YYYY-MM-DD dates when completed */
  completedDates: string[];
  createdAt: string;
}

export interface PlannedExercise {
  id: string;
  name: string;
  muscleGroup: string;
  targetSets: number;
  targetReps: string;
  restSec: number;
  /** Optional link to free-exercise-db ID for animated guides & photos */
  catalogId?: string;
  /** Optional user-attached YouTube / form guide reference URL */
  refUrl?: string;
}

export interface WorkoutPlan {
  id: string;
  name: string;
  dayLabel: string;
  shortName?: string;
  refUrl?: string;
  exercises: PlannedExercise[];
}

export interface WorkoutSetLog {
  reps: number;
  weightKg: number;
  done: boolean;
  /** Warmup / Normal / Drop / Failure set tag */
  type?: SetType;
}

export interface WorkoutExerciseLog {
  exerciseName: string;
  catalogId?: string;
  muscleGroup?: string;
  sets: WorkoutSetLog[];
}

export interface WorkoutSession {
  id: string;
  date: string; // YYYY-MM-DD
  planName: string;
  splitId?: string;
  durationMin: number;
  exercises: WorkoutExerciseLog[];
  totalVolumeKg: number;
  overloadPct?: number;
  prHighlights?: string[];
  /** Compressed WebP/JPEG data URL synced with Life Desk Calendar */
  photoDataUrl?: string;
  photoLabel?: string;
  notes?: string;
  createdAt: string;
}

export interface BodyWeightEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  note?: string;
}

export type FitnessGoalType =
  | 'fat_loss'
  | 'muscle_gain'
  | 'recomp'
  | 'endurance'
  | 'strength'
  | 'general_health';

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';

export interface FitnessPlanTargets {
  goalType: FitnessGoalType;
  /** YYYY-MM-DD projected or user-chosen target date */
  targetDate?: string;
  weeklyWorkouts: number;
  weeklyRunKm: number;
  monthlyRunKm: number;
  weeklyActiveMin: number;
  weeklyVolumeKg: number;
  dailySteps: number;
  dailyCaloriesKcal?: number;
  dailyProteinG?: number;
  dailyWaterL?: number;
  /** Target weekly weight change in kg (negative = loss, positive = gain) */
  weeklyKgDelta?: number;
  /** Baseline weight when plan was created/saved (for planned trajectory line) */
  startWeightKg?: number;
  /** YYYY-MM-DD date when plan started */
  startDate?: string;
  splitBlueprint: string;
  /** Optional suggested Mon..Sun split assignment mapped to existing plan IDs or 'rest' */
  suggestedSchedule?: Partial<Record<WeekdayShort, string>>;
  notes?: string;
  customized?: boolean;
  updatedAt: string;
}

export interface DailyWellnessLog {
  steps?: number;
  proteinG?: number;
  waterL?: number;
  caloriesKcal?: number;
  /** Optional HH:mm bedtime */
  sleepStart?: string;
  /** Optional HH:mm wake time */
  sleepEnd?: string;
  /** Computed sleep duration in minutes */
  sleepMinutes?: number;
  /** Self-rated sleep quality (1..5) */
  sleepQuality?: 1 | 2 | 3 | 4 | 5;
}

export type MealSlotDiet = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';
export type DietGoalModeId = 'cut' | 'abs' | 'maintain' | 'bulk' | 'gain';

export interface CalTrackFoodItem {
  id: string;
  date: string; // YYYY-MM-DD
  meal: MealSlotDiet;
  name: string;
  qty: number;
  unitLabel?: string;
  /** Optional recipe ingredients & prep notes used for AI re-check / calibration */
  ingredientsText?: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG?: number;
  sodiumMg?: number;
  time?: string;
  /** Optional compressed WebP/JPEG thumbnail data URL */
  photoDataUrl?: string;
  source?: 'manual' | 'saved' | 'gemini_photo' | 'gemini_text' | 'meal_planner';
  aiCalibrated?: boolean;
  aiCalibrationNote?: string;
  createdAt: string;
}

export interface CalTrackSavedFood {
  id: string;
  name: string;
  meal: MealSlotDiet;
  unitLabel?: string;
  ingredientsText?: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG?: number;
  sodiumMg?: number;
  photoDataUrl?: string;
}

export interface CalTrackIntervalReminder {
  id: string;
  title: string;
  mode: 'interval' | 'fixed';
  everyMin: number;
  time?: string; // HH:mm for fixed reminders
  tone: 'chime' | 'bell' | 'pulse' | 'harp';
  enabled: boolean;
  lastTriggeredAt?: string;
}

export interface CalTrackSettings {
  goalModeId: DietGoalModeId;
  waterTargetCups: number; // each cup = 250 ml (default 8 = 2.0L, 12 = 3.0L, etc.)
  customFoods?: CalTrackSavedFood[];
  reminders?: CalTrackIntervalReminder[];
  syncWaterToHabits?: boolean;
}

export interface BodyStatsGoals {
  heightCm?: number;
  goalWeightKg?: number;
  age?: number;
  sex?: 'male' | 'female';
  activityLevel?: ActivityLevel;
  weeklyRunGoalKm?: number;
  weeklyWorkoutsGoal?: number;
  defaultRestSec?: number;
  plan?: FitnessPlanTargets;
}

export interface RunLog {
  id: string;
  date: string; // YYYY-MM-DD
  distanceKm: number;
  durationMin: number;
  paceMinPerKm: number;
  route?: string;
  effort: 'easy' | 'moderate' | 'hard';
  notes?: string;
  createdAt: string;
}

export interface ActiveWorkoutDraft {
  splitId?: string;
  planName: string;
  startedAt: number;
  exercises: WorkoutExerciseLog[];
  notes: string;
  photoDataUrl?: string;
  photoLabel?: string;
}

export interface HabitsDatabase {
  version: number;
  habits: HabitItem[];
  workoutPlans: WorkoutPlan[];
  workoutSessions: WorkoutSession[];
  bodyWeights: BodyWeightEntry[];
  runs: RunLog[];
  monthlyRunGoalKm: number;
  /** Weekly schedule mapping: Mon..Sun -> workoutPlan.id | 'rest' */
  weeklySchedule?: Partial<Record<WeekdayShort, string>>;
  /** Single-day overrides (YYYY-MM-DD -> workoutPlan.id | 'rest') without mutating weekly routine */
  overrideSplitByDate?: Record<string, string>;
  /** Custom form reference URLs keyed by exercise catalogId or normalized exercise name */
  exerciseCustomUrls?: Record<string, string>;
  /** Personalized health & fitness goals for Analytics */
  bodyStats?: BodyStatsGoals;
  /** Optional daily check-ins (YYYY-MM-DD -> steps, protein, water, calories) */
  dailyWellness?: Record<string, DailyWellnessLog>;
  /** CalTrack Diet logs (food items, macros, micros, photos) */
  calTrackLogs?: CalTrackFoodItem[];
  /** CalTrack hydration cups per date (YYYY-MM-DD -> count of 250ml cups) */
  calTrackWaterCups?: Record<string, number>;
  /** CalTrack goal mode, custom saved foods & interval reminders */
  calTrackSettings?: CalTrackSettings;
  updatedAt: string;
}
