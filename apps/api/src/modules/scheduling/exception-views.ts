// Answers the exception routes share (moved out of `exceptions.service.ts`, slice A-04-08): an
// add's or edit's preview from the bookings «مواعيد تحتاج نقلاً» held before and after it, and a
// doctor's resolved shifts as `ResolvedShiftList` rows.
import type { ExceptionPreview, ResolvedShiftList } from '@shifa/contracts';
import { NEEDS_MOVING_RULES, timeOf } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { added, type BookingsPort, type MovingBooking } from './bookings-port.ts';
import type { shiftsOf } from './day-plan.ts';

/** What the change sends to the list (≤ 20 named); a chart the asker may not see is not named. */
export async function previewOf(
  tx: Tx,
  bookings: BookingsPort,
  change: { before: readonly MovingBooking[]; after: readonly MovingBooking[]; inactive: boolean },
  asker: { tenantId: string; userId: string; roles: readonly string[] },
): Promise<ExceptionPreview> {
  const moved = added(change.before, change.after);
  return {
    affectedCount: moved.length,
    items: await bookings.describe(
      tx,
      moved.slice(0, NEEDS_MOVING_RULES.previewItemsMax).map((b) => b.id),
      asker,
    ),
    inactive: change.inactive,
  };
}

type Resolved = Awaited<ReturnType<typeof shiftsOf>>[number];

export const resolvedView = (s: Resolved): ResolvedShiftList['shifts'][number] => ({
  date: s.date,
  start: s.start.toISOString(),
  end: s.end.toISOString(),
  startTime: timeOf(s.startMinute),
  endTime: timeOf(s.endMinute),
  mode: s.mode,
  stepMinutes: s.stepMinutes,
  capacity: s.capacity,
  source: s.source,
});
