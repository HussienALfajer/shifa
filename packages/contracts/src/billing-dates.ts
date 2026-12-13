// A calendar date that exists, for the request bodies of slice A-06-07 (an installment's due date,
// a commission rule's start). Not re-exported from the index: it is a field shape, not a named
// schema (every exported schema carries an id).
import { CalendarDate } from './patient-input.ts';

/** A `YYYY-MM-DD` that exists (no 30 February). */
export const RealDate = CalendarDate.refine((day) => {
  const at = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === day;
});
