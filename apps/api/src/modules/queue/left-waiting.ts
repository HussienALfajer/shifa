// Which patients left waiting on a finished day the automatic no-show may take (spec A-05 criterion 4;
// OD-312; audit SCH-04). It has no undo and counts against the patient, so a row is taken only when
// the day's own record says that the doctor went on without them; in doubt it stays open:
// * no device can still send something about that day (LEFT_WAITING_MS after its end);
// * the queue called somebody after they arrived. A doctor who works on paper calls nobody, and
//   everyone may have been seen;
// * nobody called is still in the room: whoever stopped pressing «التالي» may have seen the rest;
// * the doctor was not still working when the day ended: after midnight nobody can be called;
// * no visit holds anything of them.
// Asked of all the rows at once: one that stays open is asked again at every read of the queue.
import { OFFLINE_COMMAND_RULES } from '@shifa/contracts';
import { appointment, queueCall, queueEntry, queueOccurrence, type Tx } from '@shifa/db';
import { and, eq, gte, inArray, isNull, max, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { AppointmentRow } from '../appointments/index.ts';
import { seenAmong } from '../clinical/index.ts';
import { dayBounds } from '../scheduling/index.ts';

/** After the end of the day: a device without internet may send its last commands this late. */
export const LEFT_WAITING_MS = OFFLINE_COMMAND_RULES.maxAgeHours * 3_600_000;

/** A doctor who called or finished somebody this close to midnight was still working then. */
const WORKED_ON_MS = 3_600_000;

export async function leftWaiting(
  tx: Tx,
  rows: readonly AppointmentRow[],
  zone: string,
  now: Date,
): Promise<Set<string>> {
  if (rows.length === 0) return new Set();
  const other = alias(queueEntry, 'other_entry');
  const sameQueue = eq(other.queueId, queueEntry.queueId);
  const ofQueue = eq(queueCall.queueId, queueEntry.queueId);
  const calledAfter = tx
    .select({ one: sql`1` })
    .from(queueCall)
    .where(
      and(
        ofQueue,
        eq(queueCall.kind, 'call'),
        isNull(queueCall.undoneAt),
        gte(queueCall.at, queueEntry.arrivedAt),
      ),
    );
  const stillIn = tx
    .select({ one: sql`1` })
    .from(other)
    .innerJoin(appointment, eq(appointment.id, other.appointmentId))
    .where(and(sameQueue, eq(appointment.status, 'in_room')));
  const lastCall = tx
    .select({ at: max(queueCall.at) })
    .from(queueCall)
    .where(ofQueue);
  const lastMove = tx
    .select({ at: sql`max(greatest(${other.inRoomSince}, ${other.doneAt}))` })
    .from(other)
    .where(sameQueue);
  const facts = await tx
    .select({
      id: queueEntry.appointmentId,
      arrivedAt: queueEntry.arrivedAt,
      date: queueOccurrence.queueDate,
      wentOn: sql<boolean>`exists ${calledAfter}`,
      unfinished: sql<boolean>`exists ${stillIn}`,
      lastWork: sql`greatest(${lastCall}, ${lastMove})`.mapWith(queueCall.at),
    })
    .from(queueEntry)
    .innerJoin(queueOccurrence, eq(queueOccurrence.id, queueEntry.queueId))
    .where(
      inArray(
        queueEntry.appointmentId,
        rows.map((r) => r.id),
      ),
    );
  const byId = new Map(facts.map((f) => [f.id, f]));
  const passed = rows.flatMap(({ id, patientId, branchId }) => {
    const fact = byId.get(id);
    if (!fact?.arrivedAt || !fact.wentOn || fact.unfinished) return [];
    const end = dayBounds(fact.date, zone).end.getTime();
    if (end + LEFT_WAITING_MS > now.getTime()) return [];
    if (fact.lastWork.getTime() >= end - WORKED_ON_MS) return [];
    return [{ id, patientId, branchId, arrivedAt: fact.arrivedAt }];
  });
  const seen = await seenAmong(tx, passed);
  return new Set(passed.filter((p) => !seen.has(p.id)).map((p) => p.id));
}
