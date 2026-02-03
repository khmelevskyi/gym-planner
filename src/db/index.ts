// =============================================================================
// Gym Planner - Database Layer Entry Point
// =============================================================================
// This file exports the database instance and all repository functions.
// Import from '@/db' to access the full data layer API.
//
// Usage example:
//   import { db, exercises, plans, sessions } from '@/db';
//
//   // Direct database access (for advanced queries)
//   const allExercises = await db.exercises.toArray();
//
//   // Repository API (recommended)
//   const exercises = await exercises.getExercises();
//   const activePlan = await plans.getActivePlan();
//   const todaysWorkout = await sessions.getTodaysWorkout();
// =============================================================================

// Re-export the database instance for direct access when needed
export { db, GymPlannerDB } from './schema';

// Re-export repository modules as namespaces for clean API
import * as exercises from './repositories/exercise.repo';
import * as plans from './repositories/plan.repo';
import * as sessions from './repositories/session.repo';

export { exercises, plans, sessions };

// Also export individual functions for tree-shaking / direct imports
export * from './repositories/exercise.repo';
export * from './repositories/plan.repo';
export * from './repositories/session.repo';

