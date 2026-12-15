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
}

export interface WorkoutPlan {
  id: string;
  name: string;
  dayLabel: string;
  exercises: PlannedExercise[];
}

export interface WorkoutSetLog {
  reps: number;
  weightKg: number;
  done: boolean;
}

export interface WorkoutExerciseLog {
  exerciseName: string;
  sets: WorkoutSetLog[];
}

export interface WorkoutSession {
  id: string;
  date: string; // YYYY-MM-DD
  planName: string;
  durationMin: number;
  exercises: WorkoutExerciseLog[];
  totalVolumeKg: number;
  notes?: string;
  createdAt: string;
}

export interface BodyWeightEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  note?: string;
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

export interface HabitsDatabase {
  version: number;
  habits: HabitItem[];
  workoutPlans: WorkoutPlan[];
  workoutSessions: WorkoutSession[];
  bodyWeights: BodyWeightEntry[];
  runs: RunLog[];
  monthlyRunGoalKm: number;
  updatedAt: string;
}
