// What a patient's change of their appointment reads and counts (spec A-11a criteria 37, 38; slices
// A-11a-04, A-11b-04): whether it was done before, how many moves were made, and whether a time touches
// the one it already has.
import { appointmentEvent, onlineBooking, type Tx } from '@shifa/db';
import { and, eq, sql } from 'drizzle-orm';
import type { AppointmentRow } from '../appointments/index.ts';
import type { MyTerms } from './mines.ts';
import type { OnlineChoice } from './online-choice.ts';

/** Whether this very command was done before, its answer lost on the way. */
export async function isDone(tx: Tx, appointmentId: string, commandId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: appointmentEvent.id })
    .from(appointmentEvent)
    .where(
      and(
        eq(appointmentEvent.appointmentId, appointmentId),
        sql`${appointmentEvent.data} ->> 'commandId' = ${commandId}`,
      ),
    )
    .limit(1);
  return row !== undefined;
}

export async function countMove(
  tx: Tx,
  booking: Pick<MyTerms, 'appointmentId' | 'moves'>,
): Promise<void> {
  await tx
    .update(onlineBooking)
    .set({ moves: booking.moves + 1 })
    .where(eq(onlineBooking.appointmentId, booking.appointmentId));
}

/**
 * The time it already has is no move; and where the clinic must answer first, both times are held
 * at once, so the new one may not touch the old.
 */
export function overlapsOwn(
  row: AppointmentRow,
  startsAt: Date,
  { type, rule }: OnlineChoice,
): boolean {
  if (startsAt.getTime() === row.startsAt.getTime()) return true;
  const until = startsAt.getTime() + (type.durationMinutes + type.bufferMinutes) * 60_000;
  return rule.approval && startsAt < row.bufferUntil && row.startsAt.getTime() < until;
}
