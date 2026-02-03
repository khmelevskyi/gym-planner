// =============================================================================
// Exercise Repository
// =============================================================================
// CRUD operations for exercises and tags.
// Provides a clean API for components to interact with exercise data.
// =============================================================================

import { db } from '../schema';
import { generateId } from '@/utils/id';
import { createTimestamps, updateTimestamp } from '@/utils/timestamps';
import type { Exercise, ExerciseInput, Tag, UpdateInput } from '@/types';

// -----------------------------------------------------------------------------
// Exercise CRUD
// -----------------------------------------------------------------------------

/**
 * Create a new exercise.
 */
export async function createExercise(input: ExerciseInput): Promise<Exercise> {
  const exercise: Exercise = {
    id: generateId(),
    ...input,
    ...createTimestamps(),
  };

  await db.exercises.add(exercise);
  return exercise;
}

/**
 * Get all exercises, optionally filtered by tag.
 * Returns exercises sorted alphabetically by name.
 */
export async function getExercises(tagId?: string): Promise<Exercise[]> {
  if (tagId) {
    // Use multi-entry index to find exercises with this tag
    return db.exercises.where('tagIds').equals(tagId).sortBy('name');
  }
  return db.exercises.orderBy('name').toArray();
}

/**
 * Get a single exercise by ID.
 * Returns undefined if not found.
 */
export async function getExerciseById(id: string): Promise<Exercise | undefined> {
  return db.exercises.get(id);
}

/**
 * Search exercises by name (case-insensitive partial match).
 * Uses a collection filter since IndexedDB doesn't support LIKE queries.
 */
export async function searchExercises(query: string): Promise<Exercise[]> {
  const lowerQuery = query.toLowerCase();
  return db.exercises
    .filter((exercise) => exercise.name.toLowerCase().includes(lowerQuery))
    .toArray();
}

/**
 * Update an existing exercise.
 * Only updates provided fields, preserves others.
 */
export async function updateExercise(input: UpdateInput<Exercise>): Promise<void> {
  const { id, ...updates } = input;
  await db.exercises.update(id, {
    ...updates,
    ...updateTimestamp(),
  });
}

/**
 * Delete an exercise by ID.
 * Note: This doesn't cascade delete PlannedExercises or ExerciseLogs.
 * Consider implementing soft delete or cascade logic if needed.
 */
export async function deleteExercise(id: string): Promise<void> {
  await db.exercises.delete(id);
}

// -----------------------------------------------------------------------------
// Tag CRUD
// -----------------------------------------------------------------------------

/**
 * Create a new tag.
 */
export async function createTag(name: string, color?: string): Promise<Tag> {
  const tag: Tag = {
    id: generateId(),
    name,
    color,
    ...createTimestamps(),
  };

  await db.tags.add(tag);
  return tag;
}

/**
 * Get all tags, sorted alphabetically.
 */
export async function getTags(): Promise<Tag[]> {
  return db.tags.orderBy('name').toArray();
}

/**
 * Update a tag.
 */
export async function updateTag(input: UpdateInput<Tag>): Promise<void> {
  const { id, ...updates } = input;
  await db.tags.update(id, {
    ...updates,
    ...updateTimestamp(),
  });
}

/**
 * Delete a tag.
 * Note: This doesn't remove the tag from exercises' tagIds arrays.
 * Consider cleaning up orphaned references if needed.
 */
export async function deleteTag(id: string): Promise<void> {
  await db.tags.delete(id);
}

/**
 * Get tags by their IDs (for resolving exercise tags).
 * Returns tags in the order they appear in the input array.
 */
export async function getTagsByIds(ids: string[]): Promise<Tag[]> {
  const tags = await db.tags.bulkGet(ids);
  // Filter out undefined (deleted tags) and maintain order
  return tags.filter((tag): tag is Tag => tag !== undefined);
}

