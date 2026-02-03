// =============================================================================
// Gym Planner - Core Type Definitions
// =============================================================================
// All entity interfaces for the application. These types are used throughout
// the app and map directly to IndexedDB tables via Dexie.
// =============================================================================

// -----------------------------------------------------------------------------
// Base Types
// -----------------------------------------------------------------------------

/**
 * Common timestamp fields for all entities.
 * Using Unix timestamps (milliseconds) for efficient IndexedDB indexing
 * and simpler date comparisons.
 */
export interface Timestamps {
  createdAt: number;
  updatedAt: number;
}

/**
 * Base entity with ID and timestamps.
 * All storable entities extend this interface.
 */
export interface BaseEntity extends Timestamps {
  id: string;
}

// -----------------------------------------------------------------------------
// Exercise & Tags
// -----------------------------------------------------------------------------

export interface Tag extends BaseEntity {
  name: string; // e.g., "chest", "compound", "barbell"
  color?: string; // Optional hex color for UI categorization
}

export interface Exercise extends BaseEntity {
  name: string; // e.g., "Barbell Bench Press"
  description?: string; // Optional instructions or form notes
  tagIds: string[]; // References to Tag.id (many-to-many)
}

/**
 * Input type for creating a new exercise.
 * Omits auto-generated fields (id, timestamps).
 */
export type ExerciseInput = Omit<Exercise, keyof BaseEntity>;

// -----------------------------------------------------------------------------
// Training Plans
// -----------------------------------------------------------------------------

/**
 * Cycle duration for a training plan.
 * - weekly: 7-day rotation
 * - biweekly: 14-day rotation
 * - monthly: ~30-day rotation
 *
 * Note: Currently the app uses simple sequential rotation regardless of
 * cycle type. The cycleType field is reserved for future calendar-aware
 * scheduling (e.g., "start a new cycle every Monday").
 */
export type CycleType = 'weekly' | 'biweekly' | 'monthly';

export interface TrainingPlan extends BaseEntity {
  name: string; // e.g., "Push/Pull/Legs", "Upper/Lower Split"
  cycleType: CycleType;
  isActive: boolean; // Only one plan can be active at a time
}

export type TrainingPlanInput = Omit<TrainingPlan, keyof BaseEntity>;

// -----------------------------------------------------------------------------
// Workout Days & Planned Exercises
// -----------------------------------------------------------------------------

/**
 * A single workout day within a training plan.
 * Days are ordered sequentially (0, 1, 2, ...) for rotation logic.
 */
export interface WorkoutDay extends BaseEntity {
  planId: string; // FK → TrainingPlan.id
  name: string; // e.g., "Day A - Push", "Pull Day"
  order: number; // 0-indexed position in the rotation
}

export type WorkoutDayInput = Omit<WorkoutDay, keyof BaseEntity>;

/**
 * An exercise template within a workout day.
 * Defines what exercises to perform and their targets.
 */
export interface PlannedExercise {
  id: string;
  workoutDayId: string; // FK → WorkoutDay.id
  exerciseId: string; // FK → Exercise.id
  order: number; // Display/execution order within the day
  targetSets?: number; // e.g., 3
  targetReps?: string; // String to support ranges like "8-12"
  targetRpe?: number; // Rate of Perceived Exertion (1-10)
  restSeconds?: number; // Rest between sets
  notes?: string; // e.g., "Pause at bottom"
}

export type PlannedExerciseInput = Omit<PlannedExercise, 'id'>;

// -----------------------------------------------------------------------------
// Workout Sessions & Logs
// -----------------------------------------------------------------------------

export type SessionStatus = 'in_progress' | 'completed' | 'skipped';

/**
 * An actual workout session performed by the user.
 * Links to a WorkoutDay template but stores its own exercise logs.
 */
export interface WorkoutSession extends BaseEntity {
  workoutDayId: string; // FK → WorkoutDay.id
  planId: string; // Denormalized for efficient queries
  status: SessionStatus;
  startedAt: number; // When the session began
  completedAt?: number; // When the session ended (if completed)
  notes?: string; // Session-level notes
}

export type WorkoutSessionInput = Omit<WorkoutSession, keyof BaseEntity>;

/**
 * A single set within an exercise log.
 * Stored as an embedded array in ExerciseLog (not a separate table)
 * since sets are always accessed with their parent exercise.
 */
export interface SetLog {
  setNumber: number; // 1-indexed for display
  reps: number;
  weight: number; // In user's preferred unit (app-wide setting)
  rpe?: number;
  isWarmup: boolean;
  completedAt: number; // Enables rest timer calculation
}

/**
 * Log of a single exercise performed during a workout session.
 * Can be linked to a PlannedExercise or be an ad-hoc addition.
 */
export interface ExerciseLog extends BaseEntity {
  sessionId: string; // FK → WorkoutSession.id
  exerciseId: string; // FK → Exercise.id
  plannedExerciseId?: string; // FK → PlannedExercise.id (null if ad-hoc)
  order: number; // Order performed in the session
  sets: SetLog[]; // Embedded sets array
  notes?: string;
}

export type ExerciseLogInput = Omit<ExerciseLog, keyof BaseEntity>;

// -----------------------------------------------------------------------------
// Utility Types
// -----------------------------------------------------------------------------

/**
 * Type for partial updates - requires id, other fields optional.
 */
export type UpdateInput<T extends BaseEntity> = Partial<Omit<T, 'id' | 'createdAt'>> & {
  id: string;
};

