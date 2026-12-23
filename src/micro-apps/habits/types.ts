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

export interface BodyStatsGoals {
  heightCm?: number;
  goalWeightKg?: number;
  weeklyRunGoalKm?: number;
  weeklyWorkoutsGoal?: number;
  defaultRestSec?: number;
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
  updatedAt: string;
}
