// =============================================================================
// Workout Session Repository
// =============================================================================
// CRUD operations for workout sessions and exercise logs.
// Handles active session management and workout history.
// =============================================================================

import { db } from '../schema';
import { generateId } from '@/utils/id';
import { createTimestamps, updateTimestamp, now } from '@/utils/timestamps';
import type {
  WorkoutSession,
  ExerciseLog,
  ExerciseLogInput,
  SetLog,
  WorkoutDay,
} from '@/types';

// -----------------------------------------------------------------------------
// Workout Session CRUD
// -----------------------------------------------------------------------------

/**
 * Start a new workout session.
 * Sets status to 'in_progress' and records start time.
 */
export async function startSession(
  workoutDayId: string,
  planId: string
): Promise<WorkoutSession> {
  const session: WorkoutSession = {
    id: generateId(),
    workoutDayId,
    planId,
    status: 'in_progress',
    startedAt: now(),
    ...createTimestamps(),
  };

  await db.workoutSessions.add(session);
  return session;
}

/**
 * Get a session by ID.
 */
export async function getSessionById(id: string): Promise<WorkoutSession | undefined> {
  return db.workoutSessions.get(id);
}

/**
 * Get the currently in-progress session (if any).
 * Returns undefined if no session is active.
 */
export async function getInProgressSession(): Promise<WorkoutSession | undefined> {
  return db.workoutSessions.where('status').equals('in_progress').first();
}

/**
 * Get all sessions for a specific plan, newest first.
 */
export async function getSessionsByPlan(planId: string): Promise<WorkoutSession[]> {
  return db.workoutSessions.where('planId').equals(planId).reverse().sortBy('startedAt');
}

/**
 * Get all sessions for a specific workout day, newest first.
 */
export async function getSessionsByWorkoutDay(workoutDayId: string): Promise<WorkoutSession[]> {
  return db.workoutSessions
    .where('workoutDayId')
    .equals(workoutDayId)
    .reverse()
    .sortBy('startedAt');
}

/**
 * Get recent completed sessions, limited by count.
 */
export async function getRecentSessions(limit: number = 10): Promise<WorkoutSession[]> {
  return db.workoutSessions
    .where('status')
    .equals('completed')
    .reverse()
    .sortBy('completedAt')
    .then((sessions) => sessions.slice(0, limit));
}

/**
 * Get the last completed session for a plan.
 * Used for determining today's workout.
 */
export async function getLastCompletedSession(
  planId: string
): Promise<WorkoutSession | undefined> {
  const sessions = await db.workoutSessions
    .where('planId')
    .equals(planId)
    .and((s) => s.status === 'completed' && s.completedAt !== undefined)
    .reverse()
    .sortBy('completedAt');

  return sessions[0];
}

/**
 * Complete a workout session.
 * Sets status to 'completed' and records completion time.
 */
export async function completeSession(id: string, notes?: string): Promise<void> {
  await db.workoutSessions.update(id, {
    status: 'completed',
    completedAt: now(),
    notes,
    ...updateTimestamp(),
  });
}

/**
 * Skip a workout session.
 * Creates a session marked as 'skipped' for tracking purposes.
 */
export async function skipSession(workoutDayId: string, planId: string): Promise<WorkoutSession> {
  const session: WorkoutSession = {
    id: generateId(),
    workoutDayId,
    planId,
    status: 'skipped',
    startedAt: now(),
    completedAt: now(),
    ...createTimestamps(),
  };

  await db.workoutSessions.add(session);
  return session;
}

/**
 * Cancel an in-progress session.
 * Deletes the session and all its exercise logs.
 */
export async function cancelSession(id: string): Promise<void> {
  await db.transaction('rw', [db.workoutSessions, db.exerciseLogs], async () => {
    await db.exerciseLogs.where('sessionId').equals(id).delete();
    await db.workoutSessions.delete(id);
  });
}

/**
 * Update session notes.
 */
export async function updateSessionNotes(id: string, notes: string): Promise<void> {
  await db.workoutSessions.update(id, {
    notes,
    ...updateTimestamp(),
  });
}

/**
 * Delete a session and all its logs.
 */
export async function deleteSession(id: string): Promise<void> {
  await db.transaction('rw', [db.workoutSessions, db.exerciseLogs], async () => {
    await db.exerciseLogs.where('sessionId').equals(id).delete();
    await db.workoutSessions.delete(id);
  });
}

// -----------------------------------------------------------------------------
// Exercise Log CRUD
// -----------------------------------------------------------------------------

/**
 * Add an exercise log to a session.
 * Automatically sets order to be last.
 */
export async function addExerciseLog(
  input: Omit<ExerciseLogInput, 'order' | 'sets'>
): Promise<ExerciseLog> {
  // Get the highest order for this session
  const lastLog = await db.exerciseLogs
    .where('sessionId')
    .equals(input.sessionId)
    .reverse()
    .sortBy('order')
    .then((logs) => logs[0]);

  const order = lastLog ? lastLog.order + 1 : 0;

  const exerciseLog: ExerciseLog = {
    id: generateId(),
    ...input,
    order,
    sets: [], // Start with empty sets
    ...createTimestamps(),
  };

  await db.exerciseLogs.add(exerciseLog);
  return exerciseLog;
}

/**
 * Get all exercise logs for a session, sorted by order.
 */
export async function getExerciseLogs(sessionId: string): Promise<ExerciseLog[]> {
  return db.exerciseLogs
    .where('[sessionId+order]')
    .between([sessionId, 0], [sessionId, Infinity])
    .toArray();
}

/**
 * Get an exercise log by ID.
 */
export async function getExerciseLogById(id: string): Promise<ExerciseLog | undefined> {
  return db.exerciseLogs.get(id);
}

/**
 * Add a set to an exercise log.
 */
export async function addSet(
  logId: string,
  set: Omit<SetLog, 'setNumber' | 'completedAt'>
): Promise<ExerciseLog | undefined> {
  const log = await db.exerciseLogs.get(logId);
  if (!log) return undefined;

  const newSet: SetLog = {
    ...set,
    setNumber: log.sets.length + 1,
    completedAt: now(),
  };

  const updatedSets = [...log.sets, newSet];
  await db.exerciseLogs.update(logId, {
    sets: updatedSets,
    ...updateTimestamp(),
  });

  return { ...log, sets: updatedSets };
}

/**
 * Update a specific set in an exercise log.
 */
export async function updateSet(
  logId: string,
  setNumber: number,
  updates: Partial<Omit<SetLog, 'setNumber'>>
): Promise<void> {
  const log = await db.exerciseLogs.get(logId);
  if (!log) return;

  const updatedSets = log.sets.map((set) =>
    set.setNumber === setNumber ? { ...set, ...updates } : set
  );

  await db.exerciseLogs.update(logId, {
    sets: updatedSets,
    ...updateTimestamp(),
  });
}

/**
 * Remove a set from an exercise log.
 * Renumbers remaining sets to maintain sequence.
 */
export async function removeSet(logId: string, setNumber: number): Promise<void> {
  const log = await db.exerciseLogs.get(logId);
  if (!log) return;

  const updatedSets = log.sets
    .filter((set) => set.setNumber !== setNumber)
    .map((set, index) => ({ ...set, setNumber: index + 1 }));

  await db.exerciseLogs.update(logId, {
    sets: updatedSets,
    ...updateTimestamp(),
  });
}

/**
 * Update exercise log notes.
 */
export async function updateExerciseLogNotes(logId: string, notes: string): Promise<void> {
  await db.exerciseLogs.update(logId, {
    notes,
    ...updateTimestamp(),
  });
}

/**
 * Delete an exercise log.
 * Reorders remaining logs to maintain sequence.
 */
export async function deleteExerciseLog(id: string): Promise<void> {
  const log = await db.exerciseLogs.get(id);
  if (!log) return;

  await db.transaction('rw', db.exerciseLogs, async () => {
    await db.exerciseLogs.delete(id);

    // Reorder remaining logs
    const remaining = await db.exerciseLogs
      .where('sessionId')
      .equals(log.sessionId)
      .sortBy('order');

    for (let i = 0; i < remaining.length; i++) {
      if (remaining[i].order !== i) {
        await db.exerciseLogs.update(remaining[i].id, { order: i });
      }
    }
  });
}

// -----------------------------------------------------------------------------
// Exercise History
// -----------------------------------------------------------------------------

/**
 * Get the last log for a specific exercise (for pre-filling).
 * Useful for showing "last time you did X weight for Y reps".
 */
export async function getLastExerciseLog(exerciseId: string): Promise<ExerciseLog | undefined> {
  // Find completed sessions with this exercise
  const logs = await db.exerciseLogs.where('exerciseId').equals(exerciseId).toArray();

  if (logs.length === 0) return undefined;

  // Get session IDs and fetch sessions to filter by completed status
  const sessionIds = [...new Set(logs.map((l) => l.sessionId))];
  const sessions = await db.workoutSessions.bulkGet(sessionIds);

  // Create a map of session completedAt times
  const sessionCompletedAt = new Map<string, number>();
  sessions.forEach((session) => {
    if (session && session.status === 'completed' && session.completedAt) {
      sessionCompletedAt.set(session.id, session.completedAt);
    }
  });

  // Filter and sort logs by session completion time
  const completedLogs = logs
    .filter((log) => sessionCompletedAt.has(log.sessionId))
    .sort((a, b) => {
      const aTime = sessionCompletedAt.get(a.sessionId) ?? 0;
      const bTime = sessionCompletedAt.get(b.sessionId) ?? 0;
      return bTime - aTime;
    });

  return completedLogs[0];
}

/**
 * Get exercise history (all logs for an exercise, newest first).
 * Limited to a specified count for performance.
 */
export async function getExerciseHistory(
  exerciseId: string,
  limit: number = 20
): Promise<ExerciseLog[]> {
  const logs = await db.exerciseLogs.where('exerciseId').equals(exerciseId).toArray();

  // Get sessions for sorting
  const sessionIds = [...new Set(logs.map((l) => l.sessionId))];
  const sessions = await db.workoutSessions.bulkGet(sessionIds);

  const sessionCompletedAt = new Map<string, number>();
  sessions.forEach((session) => {
    if (session && session.completedAt) {
      sessionCompletedAt.set(session.id, session.completedAt);
    }
  });

  return logs
    .filter((log) => sessionCompletedAt.has(log.sessionId))
    .sort((a, b) => {
      const aTime = sessionCompletedAt.get(a.sessionId) ?? 0;
      const bTime = sessionCompletedAt.get(b.sessionId) ?? 0;
      return bTime - aTime;
    })
    .slice(0, limit);
}

// -----------------------------------------------------------------------------
// Today's Workout Algorithm
// -----------------------------------------------------------------------------
// NOTE: The core scheduling logic is in @/services/workout-scheduler.ts
// as pure functions for easy unit testing. The database-integrated version
// is in @/services/workout-scheduler.service.ts.
//
// This file re-exports a simplified interface for backward compatibility.
// For new code, prefer using the services directly.
// -----------------------------------------------------------------------------

export interface TodaysWorkoutResult {
  workoutDay: WorkoutDay | null;
  isRestDay: boolean;
  hasInProgressSession: boolean;
  inProgressSession?: WorkoutSession;
}

/**
 * Determine today's scheduled workout.
 *
 * @deprecated Use `getWorkoutSchedule()` from '@/services' for more details.
 * This function is kept for backward compatibility.
 */
export async function getTodaysWorkout(): Promise<TodaysWorkoutResult> {
  // Dynamically import to avoid circular dependencies
  const { getWorkoutSchedule } = await import('@/services/workout-scheduler.service');

  const schedule = await getWorkoutSchedule();

  return {
    workoutDay: schedule.workoutDay,
    isRestDay: schedule.alreadyTrainedToday,
    hasInProgressSession: schedule.reason === 'resume_in_progress',
    inProgressSession: schedule.sessionToResume
      ? await getSessionById(schedule.sessionToResume.id)
      : undefined,
  };
}

