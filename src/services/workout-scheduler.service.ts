// =============================================================================
// Workout Scheduler Service - Database Integration
// =============================================================================
// This service wraps the pure scheduling functions with database access.
// It fetches the required data and delegates to the pure functions.
//
// Use this in React components. Use workout-scheduler.ts directly for testing.
// =============================================================================

import { db } from '@/db/schema';
import type { WorkoutDay, WorkoutSession, TrainingPlan } from '@/types';
import {
  determineNextWorkout,
  getSuggestedWorkoutDays,
  analyzeTrainingFrequency,
  type SchedulerResult,
  type SchedulableWorkoutDay,
  type SchedulableSession,
} from './workout-scheduler';

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

/**
 * Extended result with resolved entities (not just IDs).
 */
export interface WorkoutScheduleResult extends SchedulerResult {
  /** The full WorkoutDay entity (if available) */
  workoutDay: WorkoutDay | null;
  /** The active training plan */
  activePlan: TrainingPlan | null;
  /** All workout days for the active plan */
  allWorkoutDays: WorkoutDay[];
}

// -----------------------------------------------------------------------------
// Main Service Function
// -----------------------------------------------------------------------------

/**
 * Get the recommended workout for today.
 *
 * This is the main entry point for UI components.
 * Fetches all necessary data and returns the scheduling decision.
 *
 * @example
 * ```tsx
 * function TodaysWorkout() {
 *   const [schedule, setSchedule] = useState<WorkoutScheduleResult | null>(null);
 *
 *   useEffect(() => {
 *     getWorkoutSchedule().then(setSchedule);
 *   }, []);
 *
 *   if (!schedule?.workoutDay) {
 *     return <p>No workout scheduled</p>;
 *   }
 *
 *   if (schedule.alreadyTrainedToday) {
 *     return <p>Rest day! Next: {schedule.workoutDay.name}</p>;
 *   }
 *
 *   return <StartWorkoutButton day={schedule.workoutDay} />;
 * }
 * ```
 */
export async function getWorkoutSchedule(): Promise<WorkoutScheduleResult> {
  // Fetch active plan
  const activePlan = await db.trainingPlans.where('isActive').equals(1).first();

  if (!activePlan) {
    return {
      nextWorkoutDay: null,
      workoutDay: null,
      activePlan: null,
      allWorkoutDays: [],
      reason: 'no_workout_days',
      alreadyTrainedToday: false,
      workoutsCompletedToday: 0,
      sessionToResume: null,
      planMismatch: false,
    };
  }

  // Fetch workout days for this plan (sorted by order)
  const workoutDays = await db.workoutDays
    .where('planId')
    .equals(activePlan.id)
    .sortBy('order');

  // Fetch in-progress session
  const inProgressSession = await db.workoutSessions
    .where('status')
    .equals('in_progress')
    .and((s) => s.planId === activePlan.id)
    .first();

  // Fetch completed sessions (sorted by completedAt DESC)
  const completedSessions = await db.workoutSessions
    .where('planId')
    .equals(activePlan.id)
    .and((s) => s.status === 'completed' || s.status === 'skipped')
    .reverse()
    .sortBy('completedAt');

  // Convert to schedulable types
  const schedulableWorkoutDays: SchedulableWorkoutDay[] = workoutDays.map((d) => ({
    id: d.id,
    planId: d.planId,
    order: d.order,
  }));

  const schedulableSessions: SchedulableSession[] = completedSessions.map((s) => ({
    id: s.id,
    workoutDayId: s.workoutDayId,
    planId: s.planId,
    status: s.status,
    completedAt: s.completedAt,
  }));

  const schedulableInProgress: SchedulableSession | null = inProgressSession
    ? {
        id: inProgressSession.id,
        workoutDayId: inProgressSession.workoutDayId,
        planId: inProgressSession.planId,
        status: inProgressSession.status,
        completedAt: inProgressSession.completedAt,
      }
    : null;

  // Run the pure scheduling algorithm
  const result = determineNextWorkout({
    workoutDays: schedulableWorkoutDays,
    completedSessions: schedulableSessions,
    inProgressSession: schedulableInProgress,
    currentTime: Date.now(),
  });

  // Resolve the full WorkoutDay entity
  const workoutDay = result.nextWorkoutDay
    ? workoutDays.find((d) => d.id === result.nextWorkoutDay!.id) ?? null
    : null;

  return {
    ...result,
    workoutDay,
    activePlan,
    allWorkoutDays: workoutDays,
  };
}

/**
 * Get suggested workout days in order of relevance.
 * Useful for showing a picker when user wants to do a different workout.
 */
export async function getSuggestedWorkouts(): Promise<WorkoutDay[]> {
  const activePlan = await db.trainingPlans.where('isActive').equals(1).first();

  if (!activePlan) {
    return [];
  }

  const workoutDays = await db.workoutDays
    .where('planId')
    .equals(activePlan.id)
    .sortBy('order');

  // Get last completed session
  const lastSession = await db.workoutSessions
    .where('planId')
    .equals(activePlan.id)
    .and((s) => s.status === 'completed')
    .reverse()
    .sortBy('completedAt')
    .then((sessions) => sessions[0]);

  const lastDayId = lastSession?.workoutDayId ?? null;

  const suggestions = getSuggestedWorkoutDays(
    workoutDays.map((d) => ({ id: d.id, planId: d.planId, order: d.order })),
    lastDayId
  );

  // Map back to full WorkoutDay entities
  return suggestions
    .map((s) => workoutDays.find((d) => d.id === s.id))
    .filter((d): d is WorkoutDay => d !== undefined);
}

/**
 * Analyze the user's training adherence over the past week.
 */
export async function getTrainingAdherence(
  expectedWorkoutsPerWeek: number = 3
): Promise<{
  actualCount: number;
  expectedCount: number;
  isOnTrack: boolean;
  adherencePercentage: number;
  recentSessions: WorkoutSession[];
}> {
  const activePlan = await db.trainingPlans.where('isActive').equals(1).first();

  if (!activePlan) {
    return {
      actualCount: 0,
      expectedCount: expectedWorkoutsPerWeek,
      isOnTrack: false,
      adherencePercentage: 0,
      recentSessions: [],
    };
  }

  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  const recentSessions = await db.workoutSessions
    .where('planId')
    .equals(activePlan.id)
    .and((s) => s.status === 'completed' && (s.completedAt ?? 0) >= sevenDaysAgo)
    .toArray();

  const schedulableSessions: SchedulableSession[] = recentSessions.map((s) => ({
    id: s.id,
    workoutDayId: s.workoutDayId,
    planId: s.planId,
    status: s.status,
    completedAt: s.completedAt,
  }));

  const analysis = analyzeTrainingFrequency(
    schedulableSessions,
    expectedWorkoutsPerWeek,
    7,
    Date.now()
  );

  return {
    ...analysis,
    recentSessions,
  };
}

/**
 * Check if there's an in-progress session that should be resumed.
 */
export async function getSessionToResume(): Promise<WorkoutSession | null> {
  return (
    (await db.workoutSessions.where('status').equals('in_progress').first()) ??
    null
  );
}

/**
 * Get workout history summary for display.
 */
export async function getWorkoutHistorySummary(): Promise<{
  totalWorkouts: number;
  thisWeek: number;
  thisMonth: number;
  currentStreak: number;
  longestStreak: number;
}> {
  const allSessions = await db.workoutSessions
    .where('status')
    .equals('completed')
    .toArray();

  const now = Date.now();
  const oneWeekAgo = now - 7 * 24 * 60 * 60 * 1000;
  const oneMonthAgo = now - 30 * 24 * 60 * 60 * 1000;

  const thisWeek = allSessions.filter(
    (s) => (s.completedAt ?? 0) >= oneWeekAgo
  ).length;

  const thisMonth = allSessions.filter(
    (s) => (s.completedAt ?? 0) >= oneMonthAgo
  ).length;

  // Calculate streaks (consecutive days with workouts)
  const { currentStreak, longestStreak } = calculateStreaks(allSessions);

  return {
    totalWorkouts: allSessions.length,
    thisWeek,
    thisMonth,
    currentStreak,
    longestStreak,
  };
}

// -----------------------------------------------------------------------------
// Helper: Streak Calculation
// -----------------------------------------------------------------------------

function calculateStreaks(sessions: WorkoutSession[]): {
  currentStreak: number;
  longestStreak: number;
} {
  if (sessions.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  // Get unique workout dates (normalized to midnight)
  const workoutDates = new Set<string>();
  sessions.forEach((s) => {
    if (s.completedAt) {
      const date = new Date(s.completedAt);
      const dateStr = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      workoutDates.add(dateStr);
    }
  });

  // Convert to sorted array of dates
  const sortedDates = Array.from(workoutDates)
    .map((dateStr) => {
      const [y, m, d] = dateStr.split('-').map(Number);
      const date = new Date(y, m, d);
      date.setHours(0, 0, 0, 0);
      return date.getTime();
    })
    .sort((a, b) => b - a); // DESC (most recent first)

  if (sortedDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  const oneDayMs = 24 * 60 * 60 * 1000;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayMs = today.getTime();

  // Check if the streak is current (last workout was today or yesterday)
  const lastWorkoutDate = sortedDates[0];
  const daysSinceLastWorkout = Math.floor((todayMs - lastWorkoutDate) / oneDayMs);
  const isCurrentStreak = daysSinceLastWorkout <= 1;

  // Calculate streaks
  let currentStreak = 0;
  let longestStreak = 0;
  let streak = 1;

  for (let i = 0; i < sortedDates.length - 1; i++) {
    const diff = sortedDates[i] - sortedDates[i + 1];
    const daysDiff = Math.round(diff / oneDayMs);

    if (daysDiff === 1) {
      streak++;
    } else {
      if (i === 0 || currentStreak === 0) {
        currentStreak = isCurrentStreak ? streak : 0;
      }
      longestStreak = Math.max(longestStreak, streak);
      streak = 1;
    }
  }

  // Handle the last streak
  if (currentStreak === 0 && isCurrentStreak) {
    currentStreak = streak;
  }
  longestStreak = Math.max(longestStreak, streak);

  return { currentStreak, longestStreak };
}

