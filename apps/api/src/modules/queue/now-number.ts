// The number in the room of some shift occurrences (A-11a-02: the public page and its free time say
// «الدور الآن»): the number alone, never whose it is. Read in the caller's transaction.
import { appointment, queueEntry, type Tx } from '@shifa/db';
import { and, asc, eq, inArray, isNotNull } from 'drizzle-orm';
import { keptQueues, occurrenceKey } from '../appointments/index.ts';
import type { ResolvedShift } from '../scheduling/index.ts';
import { queueIdOf } from './queue-id.ts';

const keyOf = (s: ResolvedShift) => occurrenceKey(s.date, s.startMinute);

/** The ticket number in the room of a doctor's `shift`, or null before the first and between two. */
export async function numbersInRoom(
  tx: Tx,
  tenantId: string,
  doctor: { memberId: string; branchId: string },
  zone: string,
  shifts: readonly ResolvedShift[],
): Promise<(shift: ResolvedShift) => number | null> {
  const kept = await keptQueues(
    tx,
    doctor,
    zone,
    shifts.map((s) => ({ ...s, shiftStart: s.startMinute })),
  );
  // Hours on both sides of a leave are of one queue.
  const queues = new Map(
    shifts.map((s) => {
      const { date, startMinute } = s;
      const shiftStart = kept.get(keyOf(s))?.shiftStart ?? startMinute;
      return [keyOf(s), queueIdOf(tenantId, { ...doctor, date, shiftStart })];
    }),
  );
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
              inArray(queueEntry.queueId, [...new Set(queues.values())]),
              eq(appointment.status, 'in_room'),
              isNotNull(queueEntry.ticketNumber),
            ),
          )
          .orderBy(asc(queueEntry.calledAt));
  const numbers = new Map(rows.map((r) => [r.queueId, r.number]));
  return (shift) => numbers.get(queues.get(keyOf(shift)) ?? '') ?? null;
}
