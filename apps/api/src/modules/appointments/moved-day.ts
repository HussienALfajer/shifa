// What an appointment that moved leaves behind of the day it had (spec A-11b criteria 16, 20, 75; slice
// A-11b-04): the arrival the reception took back there, and what the patient was told of that turn.
// The patient records the next arrival and hears of the next turn as of any other.
import { appointment, queueEntry, type Tx, turnAlert } from '@shifa/db';
import { and, eq, isNotNull, sql } from 'drizzle-orm';

/** Called before the row changes; `startsAt` is the new time. */
export async function forgetDay(tx: Tx, appointmentId: string, startsAt: unknown): Promise<void> {
  if (!(startsAt instanceof Date)) return;
  await tx
    .update(queueEntry)
    // Its number too: it was of the queue the appointment left.
    .set({ arrivalUndoneAt: null, ticketNumber: null, updatedAt: sql`now()` })
    .where(and(eq(queueEntry.appointmentId, appointmentId), isNotNull(queueEntry.arrivalUndoneAt)));
  await tx
    .update(turnAlert)
    .set({
      nearTold: null,
      leaveToldAt: null,
      // About the new shift's end, until its turn is read.
      until: sql`${turnAlert.until} + (${startsAt.toISOString()}::timestamptz - ${tx
        .select({ at: appointment.startsAt })
        .from(appointment)
        .where(eq(appointment.id, appointmentId))})`,
      updatedAt: sql`now()`,
    })
    .where(eq(turnAlert.appointmentId, appointmentId));
}
