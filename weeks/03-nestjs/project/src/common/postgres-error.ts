export const OVERLAP_ERROR = '23P01'; // Postgres code: exclusion constraint broken

// Drizzle wraps the database error, so look inside until we find its code
export function postgresErrorCode(error: unknown): string | undefined {
  let current: unknown = error;
  while (current instanceof Error) {
    if ('code' in current && typeof current.code === 'string') return current.code;
    current = current.cause;
  }
  return undefined;
}
