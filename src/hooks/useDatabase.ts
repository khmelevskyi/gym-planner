/**
 * Custom hooks for database operations.
 * Uses dexie-react-hooks for live queries that auto-update on data changes.
 */

import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/schema';

/**
 * Get all exercises with live updates.
 */
export function useExercises() {
  return useLiveQuery(() => db.exercises.orderBy('name').toArray(), []);
}

/**
 * Get all tags with live updates.
 */
export function useTags() {
  return useLiveQuery(() => db.tags.orderBy('name').toArray(), []);
}

/**
 * Get all training plans with live updates.
 */
export function usePlans() {
  return useLiveQuery(() => db.trainingPlans.orderBy('createdAt').reverse().toArray(), []);
}

/**
 * Get the active training plan.
 */
export function useActivePlan() {
  return useLiveQuery(() => db.trainingPlans.where('isActive').equals(1).first(), []);
}

/**
 * Get workout days for a specific plan.
 */
export function useWorkoutDays(planId: string | undefined) {
  return useLiveQuery(
    () => (planId ? db.workoutDays.where('planId').equals(planId).sortBy('order') : []),
    [planId]
  );
}

/**
 * Get planned exercises for a workout day.
 */
export function usePlannedExercises(workoutDayId: string | undefined) {
  return useLiveQuery(
    () =>
      workoutDayId
        ? db.plannedExercises.where('workoutDayId').equals(workoutDayId).sortBy('order')
        : [],
    [workoutDayId]
  );
}

/**
 * Get exercise logs for a session.
 */
export function useExerciseLogs(sessionId: string | undefined) {
  return useLiveQuery(
    () =>
      sessionId ? db.exerciseLogs.where('sessionId').equals(sessionId).sortBy('order') : [],
    [sessionId]
  );
}

/**
 * Get recent completed sessions.
 */
export function useRecentSessions(limit: number = 20) {
  return useLiveQuery(
    () =>
      db.workoutSessions
        .where('status')
        .equals('completed')
        .reverse()
        .sortBy('completedAt')
        .then((sessions) => sessions.slice(0, limit)),
    [limit]
  );
}

/**
 * Get a specific session by ID.
 */
export function useSession(sessionId: string | undefined) {
  return useLiveQuery(
    () => (sessionId ? db.workoutSessions.get(sessionId) : undefined),
    [sessionId]
  );
}

/**
 * Get a workout day by ID.
 */
export function useWorkoutDay(workoutDayId: string | undefined) {
  return useLiveQuery(
    () => (workoutDayId ? db.workoutDays.get(workoutDayId) : undefined),
    [workoutDayId]
  );
}

/**
 * Get an exercise by ID.
 */
export function useExercise(exerciseId: string | undefined) {
  return useLiveQuery(
    () => (exerciseId ? db.exercises.get(exerciseId) : undefined),
    [exerciseId]
  );
}

/**
 * Get in-progress session if any.
 */
export function useInProgressSession() {
  return useLiveQuery(
    () => db.workoutSessions.where('status').equals('in_progress').first(),
    []
  );
}

