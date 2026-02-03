// =============================================================================
// ID Generation Utility
// =============================================================================
// Uses crypto.randomUUID() for generating unique identifiers.
// This is available in all modern browsers and provides cryptographically
// secure random UUIDs without any dependencies.
// =============================================================================

/**
 * Generate a new UUID v4 identifier.
 * Used as primary keys for all database entities.
 */
export function generateId(): string {
  return crypto.randomUUID();
}

