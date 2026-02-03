// =============================================================================
// Workout Scheduler - Core Scheduling Logic
// =============================================================================
// Pure functions for determining which workout day should be performed.
// Completely decoupled from database - takes plain data as input.
// This design makes the logic easy to unit test.
//
// ALGORITHM OVERVIEW:
// 1. Workout days are ordered (0, 1, 2, ...) within a training plan
// 2. After completing the last day, rotation wraps to the first day
// 3. The next workout is determined by the last completed session
// 4. Edge cases: no history, plan changes, same-day workouts
// =============================================================================

// Note: We use our own minimal interfaces (SchedulableWorkoutDay, SchedulableSession)
// instead of the full entity types. This keeps the core logic decoupled from
// the data layer and makes testing trivial.

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

/**
 * Minimal workout day data needed for scheduling.
 * Allows passing a subset of WorkoutDay for testing.
 */
export interface SchedulableWorkoutDay {
  id: string;
  planId: string;
  order: number;
}

/**
 * Minimal session data needed for scheduling.
 */
export interface SchedulableSession {
  id: string;
  workoutDayId: string;
  planId: string;
  status: 'in_progress' | 'completed' | 'skipped';
  completedAt?: number;
}

/**
 * Input data for the scheduler.
 * All required context is passed explicitly - no hidden dependencies.
 */
export interface SchedulerInput {
  /** All workout days for the active plan, sorted by order ASC */
  workoutDays: SchedulableWorkoutDay[];
  /** All completed/skipped sessions for the active plan, sorted by completedAt DESC */
  completedSessions: SchedulableSession[];
  /** Currently in-progress session, if any */
  inProgressSession: SchedulableSession | null;
  /** Current timestamp (milliseconds) - injectable for testing */
  currentTime: number;
}

/**
 * Result of the scheduling algorithm.
 */
export interface SchedulerResult {
  /** The workout day to perform (null if no valid workout found) */
  nextWorkoutDay: SchedulableWorkoutDay | null;
  
  /** Why this workout was selected */
  reason: SchedulerReason;
  
  /** User has already completed a workout today */
  alreadyTrainedToday: boolean;
  
  /** Number of workouts completed today */
  workoutsCompletedToday: number;
  
  /** The session to resume (if reason is 'resume_in_progress') */
  sessionToResume: SchedulableSession | null;
  
  /** Detected that the plan changed since last workout */
  planMismatch: boolean;
}

/**
 * Reason codes for the scheduling decision.
 * Useful for UI messaging and debugging.
 */
export type SchedulerReason =
  | 'no_workout_days'        // Plan has no workout days configured
  | 'resume_in_progress'     // User has an unfinished session
  | 'first_workout'          // No workout history - start with first day
  | 'next_in_rotation'       // Normal case - next day in sequence
  | 'rotation_complete'      // Completed last day, starting new cycle
  | 'plan_changed'           // Last workout was from different plan, reset to first
  | 'workout_day_not_found'; // Last workout day no longer exists

// -----------------------------------------------------------------------------
// Core Algorithm
// -----------------------------------------------------------------------------

/**
 * Determine which workout day should be performed next.
 *
 * This is a PURE FUNCTION - given the same input, always returns the same output.
 * No side effects, no database calls, no date generation.
 *
 * @param input - All data needed for the scheduling decision
 * @returns The recommended workout day and metadata
 *
 * @example
 * ```ts
 * const result = determineNextWorkout({
 *   workoutDays: [dayA, dayB, dayC],
 *   completedSessions: [lastSession],
 *   inProgressSession: null,
 *   currentTime: Date.now(),
 * });
 *
 * if (result.nextWorkoutDay && !result.alreadyTrainedToday) {
 *   startWorkout(result.nextWorkoutDay);
 * }
 * ```
 */
export function determineNextWorkout(input: SchedulerInput): SchedulerResult {
  const { workoutDays, completedSessions, inProgressSession, currentTime } = input;

  // Base result template
  const baseResult: SchedulerResult = {
    nextWorkoutDay: null,
    reason: 'no_workout_days',
    alreadyTrainedToday: false,
    workoutsCompletedToday: 0,
    sessionToResume: null,
    planMismatch: false,
  };

  // -----------------------------
  // Case 1: No workout days exist
  // -----------------------------
  if (workoutDays.length === 0) {
    return baseResult;
  }

  // Calculate today's workout stats
  const todayStats = calculateTodayStats(completedSessions, currentTime);

  // -----------------------------
  // Case 2: Resume in-progress session
  // -----------------------------
  if (inProgressSession) {
    const dayToResume = workoutDays.find((d) => d.id === inProgressSession.workoutDayId);

    return {
      ...baseResult,
      nextWorkoutDay: dayToResume ?? workoutDays[0], // Fallback to first if day deleted
      reason: 'resume_in_progress',
      alreadyTrainedToday: todayStats.alreadyTrainedToday,
      workoutsCompletedToday: todayStats.count,
      sessionToResume: inProgressSession,
      planMismatch: dayToResume === undefined,
    };
  }

  // -----------------------------
  // Case 3: No completed sessions (first workout ever)
  // -----------------------------
  if (completedSessions.length === 0) {
    return {
      ...baseResult,
      nextWorkoutDay: workoutDays[0], // Start with first day
      reason: 'first_workout',
      alreadyTrainedToday: false,
      workoutsCompletedToday: 0,
    };
  }

  // Get the most recent completed session
  const lastSession = completedSessions[0]; // Already sorted DESC by completedAt

  // -----------------------------
  // Case 4: Plan changed (last session was from a different plan)
  // -----------------------------
  // This shouldn't happen if completedSessions is properly filtered,
  // but we handle it defensively
  const planId = workoutDays[0].planId;
  if (lastSession.planId !== planId) {
    return {
      ...baseResult,
      nextWorkoutDay: workoutDays[0],
      reason: 'plan_changed',
      alreadyTrainedToday: todayStats.alreadyTrainedToday,
      workoutsCompletedToday: todayStats.count,
      planMismatch: true,
    };
  }

  // -----------------------------
  // Case 5: Find the workout day from last session
  // -----------------------------
  const lastDayIndex = workoutDays.findIndex((d) => d.id === lastSession.workoutDayId);

  // Workout day no longer exists (was deleted)
  if (lastDayIndex === -1) {
    return {
      ...baseResult,
      nextWorkoutDay: workoutDays[0],
      reason: 'workout_day_not_found',
      alreadyTrainedToday: todayStats.alreadyTrainedToday,
      workoutsCompletedToday: todayStats.count,
      planMismatch: true, // Structure changed
    };
  }

  // -----------------------------
  // Case 6: Calculate next day in rotation
  // -----------------------------
  const isLastDay = lastDayIndex === workoutDays.length - 1;
  const nextIndex = (lastDayIndex + 1) % workoutDays.length;
  const nextDay = workoutDays[nextIndex];

  return {
    ...baseResult,
    nextWorkoutDay: nextDay,
    reason: isLastDay ? 'rotation_complete' : 'next_in_rotation',
    alreadyTrainedToday: todayStats.alreadyTrainedToday,
    workoutsCompletedToday: todayStats.count,
  };
}

// -----------------------------------------------------------------------------
// Helper Functions
// -----------------------------------------------------------------------------

/**
 * Calculate statistics about today's workouts.
 */
function calculateTodayStats(
  sessions: SchedulableSession[],
  currentTime: number
): { alreadyTrainedToday: boolean; count: number } {
  const todaysSessions = sessions.filter((s) =>
    s.completedAt !== undefined && isSameDay(s.completedAt, currentTime)
  );

  return {
    alreadyTrainedToday: todaysSessions.length > 0,
    count: todaysSessions.length,
  };
}

/**
 * Check if two timestamps fall on the same calendar day (local timezone).
 * Extracted as a separate function for testability.
 */
export function isSameDay(timestamp1: number, timestamp2: number): boolean {
  const date1 = new Date(timestamp1);
  const date2 = new Date(timestamp2);
  return (
    date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate()
  );
}

/**
 * Get the position in the rotation for a given workout day.
 * Returns -1 if the day is not found.
 */
export function getRotationPosition(
  workoutDayId: string,
  workoutDays: SchedulableWorkoutDay[]
): number {
  return workoutDays.findIndex((d) => d.id === workoutDayId);
}

/**
 * Calculate how many days until a full rotation completes.
 * Useful for showing "X more workouts until cycle resets".
 */
export function getRemainingDaysInCycle(
  currentDayIndex: number,
  totalDays: number
): number {
  if (totalDays === 0) return 0;
  return totalDays - currentDayIndex - 1;
}

/**
 * Determine if the user is on track with their training frequency.
 * Compares actual workouts to expected based on days elapsed.
 *
 * @param sessions - Completed sessions (sorted by completedAt DESC)
 * @param expectedFrequency - Expected workouts per week (e.g., 3 for 3x/week)
 * @param daysPeriod - Number of days to analyze (default: 7)
 * @returns Object with actual count, expected count, and on-track status
 */
export function analyzeTrainingFrequency(
  sessions: SchedulableSession[],
  expectedFrequency: number,
  daysPeriod: number = 7,
  currentTime: number = Date.now()
): {
  actualCount: number;
  expectedCount: number;
  isOnTrack: boolean;
  adherencePercentage: number;
} {
  const periodStart = currentTime - daysPeriod * 24 * 60 * 60 * 1000;

  const sessionsInPeriod = sessions.filter(
    (s) => s.completedAt !== undefined && s.completedAt >= periodStart
  );

  const actualCount = sessionsInPeriod.length;
  const expectedCount = expectedFrequency;

  return {
    actualCount,
    expectedCount,
    isOnTrack: actualCount >= expectedCount,
    adherencePercentage: expectedCount > 0 ? Math.round((actualCount / expectedCount) * 100) : 100,
  };
}

// -----------------------------------------------------------------------------
// Multiple Same-Day Workouts
// -----------------------------------------------------------------------------

/**
 * When multiple workouts are done on the same day, determine the next workout.
 * This handles the edge case where a user does 2+ sessions in one day.
 *
 * The algorithm uses the LAST completed workout of the day to determine rotation,
 * not the first. This means doing Day A and Day B on the same day will result
 * in Day C being next.
 */
export function getNextAfterMultipleSameDayWorkouts(
  workoutDays: SchedulableWorkoutDay[],
  sameDaySessions: SchedulableSession[]
): SchedulableWorkoutDay | null {
  if (workoutDays.length === 0 || sameDaySessions.length === 0) {
    return null;
  }

  // Sort by completedAt to get the chronologically last session of the day
  const sortedSessions = [...sameDaySessions].sort((a, b) => {
    const aTime = a.completedAt ?? 0;
    const bTime = b.completedAt ?? 0;
    return bTime - aTime; // DESC
  });

  const lastSession = sortedSessions[0];
  const lastDayIndex = workoutDays.findIndex((d) => d.id === lastSession.workoutDayId);

  if (lastDayIndex === -1) {
    return workoutDays[0]; // Fallback
  }

  const nextIndex = (lastDayIndex + 1) % workoutDays.length;
  return workoutDays[nextIndex];
}

// -----------------------------------------------------------------------------
// Workout Day Suggestions
// -----------------------------------------------------------------------------

/**
 * Get a list of suggested workout days, ordered by relevance.
 * Useful for showing alternatives or letting user pick a different day.
 *
 * Order:
 * 1. The calculated next workout day
 * 2. Other days in rotation order starting from next
 */
export function getSuggestedWorkoutDays(
  workoutDays: SchedulableWorkoutDay[],
  lastCompletedDayId: string | null
): SchedulableWorkoutDay[] {
  if (workoutDays.length === 0) return [];

  if (!lastCompletedDayId) {
    // No history - return in natural order
    return [...workoutDays];
  }

  const lastIndex = workoutDays.findIndex((d) => d.id === lastCompletedDayId);

  if (lastIndex === -1) {
    // Day not found - return in natural order
    return [...workoutDays];
  }

  // Reorder starting from next day
  const result: SchedulableWorkoutDay[] = [];
  for (let i = 0; i < workoutDays.length; i++) {
    const index = (lastIndex + 1 + i) % workoutDays.length;
    result.push(workoutDays[index]);
  }

  return result;
}

