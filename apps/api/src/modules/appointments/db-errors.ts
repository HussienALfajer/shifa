// The database errors booking and the lifecycle answer (slices A-04-04, A-04-05): a double booking
// (the exclusion constraints, 23P01), a key taken (23505), a deadlock (40P01), the merged-chart
// guard (23514). Read from the error or its cause, never from its message.
import { APPOINTMENT_KEY, DOCTOR_EXCLUSION, ROOM_EXCLUSION } from './appointment-store.ts';

/** The merged-chart guard's constraint name (A-03-08). */
export const MERGED_CHART = 'patient_merged_read_only';

/** A database error of `codes` (on `constraint` when given): the error or its cause. */
export function violates(err: unknown, codes: readonly string[], constraint?: string): boolean {
  for (let e: unknown = err, depth = 0; e && depth < 3; depth += 1) {
    const c = e as { code?: unknown; constraint?: unknown; cause?: unknown };
    const onIt = constraint === undefined || c.constraint === constraint;
    if (typeof c.code === 'string' && codes.includes(c.code) && onIt) return true;
    e = c.cause;
  }
  return false;
}

export const isDoubleBooking = (err: unknown): boolean =>
  violates(err, ['23P01'], DOCTOR_EXCLUSION) || violates(err, ['23P01'], ROOM_EXCLUSION);

export const isDeadlock = (err: unknown): boolean => violates(err, ['40P01']);

export const isIdTaken = (err: unknown): boolean => violates(err, ['23505'], APPOINTMENT_KEY);

export const isMergedChart = (err: unknown): boolean => violates(err, ['23514'], MERGED_CHART);

/** Runs of one write at most (a deadlock is run again). */
export const RETRIES = 3;

/**
 * Runs `attempt` again on a deadlock: two overlapping writes can wait on each other inside the
 * exclusion check, and the database aborts one (40P01); run again, it meets the other's row
 * (A-04-04 review B1).
 */
export async function withDeadlockRetry<T>(attempt: () => Promise<T>): Promise<T> {
  for (let tries = 1; ; tries += 1) {
    try {
      return await attempt();
    } catch (err) {
      if (isDeadlock(err) && tries < RETRIES) continue;
      throw err;
    }
  }
}
