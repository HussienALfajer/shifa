// Helpers for the tests of patients who checked in and left (left-waiting, left-seen): a day made
// one of days ago, with the queue its appointments are in, and a queue that went on.
import { appointment, queueCall, queueEntry, queueOccurrence } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq, inArray, sql } from 'drizzle-orm';
import { backOf, callEntryOf, called } from './call-support.ts';
import {
  arrived,
  cardOf,
  command,
  type DayWorld,
  type Member,
  moved,
  noShowOf,
  today,
} from './support.ts';

/** Moves appointments of one queue, and that queue with its times and calls, back by `days`. */
export async function back(id: string, days: number, ...others: string[]): Promise<void> {
  const db = superuserDb(workerDatabaseName());
  const by = sql`make_interval(hours => ${days * 24})`;
  const [entry] = await db.select().from(queueEntry).where(eq(queueEntry.appointmentId, id));
  const queueId = entry?.queueId ?? '';
  await db
    .update(appointment)
    .set({
      startsAt: sql`${appointment.startsAt} - ${by}`,
      endsAt: sql`${appointment.endsAt} - ${by}`,
      bufferUntil: sql`${appointment.bufferUntil} - ${by}`,
    })
    .where(inArray(appointment.id, [id, ...others]));
  await db
    .update(queueOccurrence)
    .set({
      queueDate: sql`${queueOccurrence.queueDate} - ${days}::int`,
      startsAt: sql`${queueOccurrence.startsAt} - ${by}`,
      endsAt: sql`${queueOccurrence.endsAt} - ${by}`,
    })
    .where(eq(queueOccurrence.id, queueId));
  await db
    .update(queueEntry)
    .set({
      arrivedAt: sql`${queueEntry.arrivedAt} - ${by}`,
      calledAt: sql`${queueEntry.calledAt} - ${by}`,
      inRoomSince: sql`${queueEntry.inRoomSince} - ${by}`,
      doneAt: sql`${queueEntry.doneAt} - ${by}`,
    })
    .where(eq(queueEntry.queueId, queueId));
  await db
    .update(queueCall)
    .set({ at: sql`${queueCall.at} - ${by}` })
    .where(eq(queueCall.queueId, queueId));
}

/** The queue goes on: another patient, booked as `id`, comes a second later and is called in. */
export async function callsAnother(w: DayWorld, doctor: Member, id: string): Promise<void> {
  w.clock.advanceBy(1000);
  await arrived(w, id);
  const { version } = cardOf(await today(w), doctor.membershipId);
  called(await callEntryOf(w, w.desk.cookie, id, version));
}

/** And turns out to have left: the room is empty again. */
export async function sendsAway(w: DayWorld, id: string): Promise<void> {
  moved(await backOf(w, w.desk.cookie, id));
  moved(await noShowOf(w.world.app, w.desk.cookie, id, command(w.clock)));
}
