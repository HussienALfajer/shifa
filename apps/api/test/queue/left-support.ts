// Helpers for the tests of patients who checked in and left (left-waiting, left-seen): a day made
// one of days ago, with the queue its appointments are in.
import { appointment, queueEntry, queueOccurrence } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq, sql } from 'drizzle-orm';

/** Moves an appointment and the queue it is in back by `days`. */
export async function back(id: string, days: number): Promise<void> {
  const db = superuserDb(workerDatabaseName());
  const by = sql`make_interval(hours => ${days * 24})`;
  const [entry] = await db.select().from(queueEntry).where(eq(queueEntry.appointmentId, id));
  await db
    .update(appointment)
    .set({
      startsAt: sql`${appointment.startsAt} - ${by}`,
      endsAt: sql`${appointment.endsAt} - ${by}`,
      bufferUntil: sql`${appointment.bufferUntil} - ${by}`,
    })
    .where(eq(appointment.id, id));
  await db
    .update(queueOccurrence)
    .set({
      queueDate: sql`${queueOccurrence.queueDate} - ${days}::int`,
      startsAt: sql`${queueOccurrence.startsAt} - ${by}`,
      endsAt: sql`${queueOccurrence.endsAt} - ${by}`,
    })
    .where(eq(queueOccurrence.id, entry?.queueId ?? ''));
}
