// =============================================================================
// Training Plan Repository
// =============================================================================
// CRUD operations for training plans, workout days, and planned exercises.
// Handles the hierarchical relationship: Plan → Days → Exercises
// =============================================================================

import { db } from '../schema';
import { generateId } from '@/utils/id';
import { createTimestamps, updateTimestamp } from '@/utils/timestamps';
import type {
  TrainingPlan,
  TrainingPlanInput,
  WorkoutDay,
  WorkoutDayInput,
  PlannedExercise,
  PlannedExerciseInput,
  UpdateInput,
} from '@/types';

// -----------------------------------------------------------------------------
// Training Plan CRUD
// -----------------------------------------------------------------------------

/**
 * Create a new training plan.
 * If isActive is true, deactivates all other plans first.
 */
export async function createPlan(input: TrainingPlanInput): Promise<TrainingPlan> {
  const plan: TrainingPlan = {
    id: generateId(),
    ...input,
    ...createTimestamps(),
  };

  await db.transaction('rw', db.trainingPlans, async () => {
    // Ensure only one active plan
    if (plan.isActive) {
      await db.trainingPlans.where('isActive').equals(1).modify({ isActive: false });
    }
    await db.trainingPlans.add(plan);
  });

  return plan;
}

/**
 * Get all training plans, newest first.
 */
export async function getPlans(): Promise<TrainingPlan[]> {
  return db.trainingPlans.orderBy('createdAt').reverse().toArray();
}

/**
 * Get the currently active training plan.
 * Returns undefined if no plan is active.
 */
export async function getActivePlan(): Promise<TrainingPlan | undefined> {
  // Dexie stores booleans as 1/0 in indexes
  return db.trainingPlans.where('isActive').equals(1).first();
}

/**
 * Get a plan by ID.
 */
export async function getPlanById(id: string): Promise<TrainingPlan | undefined> {
  return db.trainingPlans.get(id);
}

/**
 * Update a training plan.
 * Handles isActive flag to ensure only one active plan.
 */
export async function updatePlan(input: UpdateInput<TrainingPlan>): Promise<void> {
  const { id, ...updates } = input;

  await db.transaction('rw', db.trainingPlans, async () => {
    // If setting this plan as active, deactivate others first
    if (updates.isActive === true) {
      await db.trainingPlans
        .where('isActive')
        .equals(1)
        .and((plan) => plan.id !== id)
        .modify({ isActive: false });
    }

    await db.trainingPlans.update(id, {
      ...updates,
      ...updateTimestamp(),
    });
  });
}

/**
 * Set a plan as active (convenience method).
 */
export async function setActivePlan(id: string): Promise<void> {
  await updatePlan({ id, isActive: true });
}

/**
 * Delete a training plan and all its workout days and planned exercises.
 * Uses a transaction for atomicity.
 */
export async function deletePlan(id: string): Promise<void> {
  await db.transaction('rw', [db.trainingPlans, db.workoutDays, db.plannedExercises], async () => {
    // Get all workout days for this plan
    const dayIds = await db.workoutDays.where('planId').equals(id).primaryKeys();

    // Delete all planned exercises for those days
    await db.plannedExercises.where('workoutDayId').anyOf(dayIds).delete();

    // Delete all workout days
    await db.workoutDays.where('planId').equals(id).delete();

    // Delete the plan itself
    await db.trainingPlans.delete(id);
  });
}

// -----------------------------------------------------------------------------
// Workout Day CRUD
// -----------------------------------------------------------------------------

/**
 * Create a new workout day in a plan.
 * Automatically sets order to be last in the sequence.
 */
export async function createWorkoutDay(
  input: Omit<WorkoutDayInput, 'order'>
): Promise<WorkoutDay> {
  // Get the highest order number for this plan
  const lastDay = await db.workoutDays
    .where('planId')
    .equals(input.planId)
    .reverse()
    .sortBy('order')
    .then((days) => days[0]);

  const order = lastDay ? lastDay.order + 1 : 0;

  const workoutDay: WorkoutDay = {
    id: generateId(),
    ...input,
    order,
    ...createTimestamps(),
  };

  await db.workoutDays.add(workoutDay);
  return workoutDay;
}

/**
 * Get all workout days for a plan, sorted by order.
 */
export async function getWorkoutDays(planId: string): Promise<WorkoutDay[]> {
  return db.workoutDays.where('[planId+order]').between([planId, 0], [planId, Infinity]).toArray();
}

/**
 * Get a workout day by ID.
 */
export async function getWorkoutDayById(id: string): Promise<WorkoutDay | undefined> {
  return db.workoutDays.get(id);
}

/**
 * Update a workout day.
 */
export async function updateWorkoutDay(input: UpdateInput<WorkoutDay>): Promise<void> {
  const { id, ...updates } = input;
  await db.workoutDays.update(id, {
    ...updates,
    ...updateTimestamp(),
  });
}

/**
 * Reorder workout days within a plan.
 * Takes an array of day IDs in the new order.
 */
export async function reorderWorkoutDays(dayIds: string[]): Promise<void> {
  await db.transaction('rw', db.workoutDays, async () => {
    for (let i = 0; i < dayIds.length; i++) {
      await db.workoutDays.update(dayIds[i], {
        order: i,
        ...updateTimestamp(),
      });
    }
  });
}

/**
 * Delete a workout day and its planned exercises.
 * Reorders remaining days to maintain sequence.
 */
export async function deleteWorkoutDay(id: string): Promise<void> {
  const day = await db.workoutDays.get(id);
  if (!day) return;

  await db.transaction('rw', [db.workoutDays, db.plannedExercises], async () => {
    // Delete planned exercises for this day
    await db.plannedExercises.where('workoutDayId').equals(id).delete();

    // Delete the day
    await db.workoutDays.delete(id);

    // Reorder remaining days
    const remainingDays = await db.workoutDays
      .where('planId')
      .equals(day.planId)
      .sortBy('order');

    for (let i = 0; i < remainingDays.length; i++) {
      if (remainingDays[i].order !== i) {
        await db.workoutDays.update(remainingDays[i].id, { order: i });
      }
    }
  });
}

// -----------------------------------------------------------------------------
// Planned Exercise CRUD
// -----------------------------------------------------------------------------

/**
 * Add an exercise to a workout day.
 * Automatically sets order to be last.
 */
export async function addPlannedExercise(
  input: Omit<PlannedExerciseInput, 'order'>
): Promise<PlannedExercise> {
  // Get the highest order for this workout day
  const lastExercise = await db.plannedExercises
    .where('workoutDayId')
    .equals(input.workoutDayId)
    .reverse()
    .sortBy('order')
    .then((exercises) => exercises[0]);

  const order = lastExercise ? lastExercise.order + 1 : 0;

  const plannedExercise: PlannedExercise = {
    id: generateId(),
    ...input,
    order,
  };

  await db.plannedExercises.add(plannedExercise);
  return plannedExercise;
}

/**
 * Get all planned exercises for a workout day, sorted by order.
 */
export async function getPlannedExercises(workoutDayId: string): Promise<PlannedExercise[]> {
  return db.plannedExercises
    .where('[workoutDayId+order]')
    .between([workoutDayId, 0], [workoutDayId, Infinity])
    .toArray();
}

/**
 * Update a planned exercise.
 */
export async function updatePlannedExercise(
  input: Partial<PlannedExercise> & { id: string }
): Promise<void> {
  const { id, ...updates } = input;
  await db.plannedExercises.update(id, updates);
}

/**
 * Reorder planned exercises within a workout day.
 */
export async function reorderPlannedExercises(exerciseIds: string[]): Promise<void> {
  await db.transaction('rw', db.plannedExercises, async () => {
    for (let i = 0; i < exerciseIds.length; i++) {
      await db.plannedExercises.update(exerciseIds[i], { order: i });
    }
  });
}

/**
 * Remove a planned exercise from a workout day.
 */
export async function removePlannedExercise(id: string): Promise<void> {
  const exercise = await db.plannedExercises.get(id);
  if (!exercise) return;

  await db.transaction('rw', db.plannedExercises, async () => {
    await db.plannedExercises.delete(id);

    // Reorder remaining exercises
    const remaining = await db.plannedExercises
      .where('workoutDayId')
      .equals(exercise.workoutDayId)
      .sortBy('order');

    for (let i = 0; i < remaining.length; i++) {
      if (remaining[i].order !== i) {
        await db.plannedExercises.update(remaining[i].id, { order: i });
      }
    }
  });
}

