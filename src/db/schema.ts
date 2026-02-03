// =============================================================================
// Gym Planner - Dexie Database Schema
// =============================================================================
// This file defines the IndexedDB schema using Dexie.js. Each table maps to
// a TypeScript interface from @/types. Indexes are carefully chosen to support
// the app's query patterns while keeping storage overhead minimal.
// =============================================================================

import Dexie, { type EntityTable } from 'dexie';
import type {
  Tag,
  Exercise,
  TrainingPlan,
  WorkoutDay,
  PlannedExercise,
  WorkoutSession,
  ExerciseLog,
} from '@/types';

/**
 * GymPlannerDB - Main database class extending Dexie.
 *
 * Table declarations use Dexie's EntityTable type for proper TypeScript inference.
 * The string generic parameter represents the primary key type (always 'id').
 */
export class GymPlannerDB extends Dexie {
  // Table declarations - these are populated by Dexie at runtime
  tags!: EntityTable<Tag, 'id'>;
  exercises!: EntityTable<Exercise, 'id'>;
  trainingPlans!: EntityTable<TrainingPlan, 'id'>;
  workoutDays!: EntityTable<WorkoutDay, 'id'>;
  plannedExercises!: EntityTable<PlannedExercise, 'id'>;
  workoutSessions!: EntityTable<WorkoutSession, 'id'>;
  exerciseLogs!: EntityTable<ExerciseLog, 'id'>;

  constructor() {
    super('GymPlannerDB');

    // -------------------------------------------------------------------------
    // Schema Definition - Version 1
    // -------------------------------------------------------------------------
    // Format: 'primaryKey, index1, index2, ...'
    // Special prefixes:
    //   &  = unique index
    //   *  = multi-entry index (for arrays)
    //   ++ = auto-increment (not used here - we use UUIDs)
    //   [a+b] = compound index
    // -------------------------------------------------------------------------
    this.version(1).stores({
      // Tags: Simple lookup table for exercise categorization
      // Indexed: name (for alphabetical sorting/searching)
      tags: 'id, name',

      // Exercises: Core exercise library
      // Indexed:
      //   - name: for search/sort
      //   - *tagIds: multi-entry for filtering by tag
      //   - createdAt: for "recently added" queries
      exercises: 'id, name, *tagIds, createdAt',

      // Training Plans: Workout program templates
      // Indexed:
      //   - isActive: to quickly find the current active plan
      //   - createdAt: for listing in chronological order
      trainingPlans: 'id, isActive, createdAt',

      // Workout Days: Days within a training plan (Day A, Day B, etc.)
      // Indexed:
      //   - planId: to fetch all days for a plan
      //   - [planId+order]: compound index for ordered queries within a plan
      //     This is the primary query pattern: "get all days for plan X, sorted"
      workoutDays: 'id, planId, [planId+order]',

      // Planned Exercises: Exercise templates within workout days
      // Indexed:
      //   - workoutDayId: to fetch all exercises for a workout day
      //   - exerciseId: to find all usages of an exercise across plans
      //   - [workoutDayId+order]: for ordered queries within a day
      plannedExercises: 'id, workoutDayId, exerciseId, [workoutDayId+order]',

      // Workout Sessions: Actual workout instances performed
      // Indexed:
      //   - planId: to find sessions for a specific plan
      //   - workoutDayId: to find all instances of a specific day
      //   - status: to find in-progress sessions
      //   - completedAt: for history queries and "last completed" logic
      //   - startedAt: for chronological listing
      workoutSessions: 'id, planId, workoutDayId, status, completedAt, startedAt',

      // Exercise Logs: Individual exercise performance records
      // Indexed:
      //   - sessionId: to fetch all logs for a session
      //   - exerciseId: for exercise history/progress tracking
      //   - [sessionId+order]: for ordered display within a session
      exerciseLogs: 'id, sessionId, exerciseId, [sessionId+order]',
    });
  }
}

// =============================================================================
// Database Singleton Instance
// =============================================================================
// Export a single instance to be used throughout the app.
// Dexie handles connection management internally.
// =============================================================================

export const db = new GymPlannerDB();

