// The number in the room of some shift occurrences (A-11a-02: the public page and its free time say
// «الدور الآن»): the number alone, never whose it is. Read in the caller's transaction.
import { appointment, queueEntry, type Tx } from '@shifa/db';
import { and, asc, eq, inArray, isNotNull } from 'drizzle-orm';
import { type OccurrenceKey, queueIdOf } from './queue-id.ts';

const keyOf = (o: OccurrenceKey) => JSON.stringify([o.memberId, o.branchId, o.date, o.shiftStart]);

/** The ticket number in the room of `occurrence`, or null before the first and between two. */
export async function numbersInRoom(
  tx: Tx,
  tenantId: string,
  occurrences: readonly OccurrenceKey[],
): Promise<(occurrence: OccurrenceKey) => number | null> {
  const queues = new Map(occurrences.map((o) => [queueIdOf(tenantId, o), keyOf(o)]));
  const rows =
    queues.size === 0
      ? []
      : await tx
          .select({ queueId: queueEntry.queueId, number: queueEntry.ticketNumber })
          .from(queueEntry)
          .innerJoin(
            appointment,
            and(
              eq(appointment.tenantId, queueEntry.tenantId),
              eq(appointment.id, queueEntry.appointmentId),
            ),
          )
          .where(
            and(
              inArray(queueEntry.queueId, [...queues.keys()]),
              eq(appointment.status, 'in_room'),
              isNotNull(queueEntry.ticketNumber),
            ),
          )
          .orderBy(asc(queueEntry.calledAt));
  const numbers = new Map(rows.map((r) => [queues.get(r.queueId), r.number]));
  return (o) => numbers.get(keyOf(o)) ?? null;
}
