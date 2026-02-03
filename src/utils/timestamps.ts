// =============================================================================
// Timestamp Utilities
// =============================================================================
// Helper functions for working with Unix timestamps (milliseconds).
// All entities use Unix timestamps for efficient IndexedDB indexing.
// =============================================================================

/**
 * Get the current timestamp in milliseconds.
 */
export function now(): number {
  return Date.now();
}

/**
 * Create timestamp fields for a new entity.
 */
export function createTimestamps() {
  const timestamp = now();
  return {
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

/**
 * Create updated timestamp for entity modifications.
 */
export function updateTimestamp() {
  return {
    updatedAt: now(),
  };
}

/**
 * Check if two timestamps fall on the same calendar day.
 * Uses local timezone for comparison.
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
 * Get the start of today (midnight) as a timestamp.
 */
export function startOfToday(): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today.getTime();
}

