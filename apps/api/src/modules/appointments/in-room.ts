// Whose appointment is in the room now (slices A-07-07, A-07-09): what the clinical record asks.
import { appointment, type Tx } from '@shifa/db';
import { and, desc, eq, inArray } from 'drizzle-orm';
import type { AppointmentRow } from './appointment-store.ts';

/** Which of these appointments have their patient in the room now (A-07-07). */
export async function appointmentsInRoom(tx: Tx, ids: readonly string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await tx
    .select({ id: appointment.id })
    .from(appointment)
    .where(and(inArray(appointment.id, [...ids]), eq(appointment.status, 'in_room')));
  return new Set(rows.map((r) => r.id));
}

/** The patient's appointment in a room of the branch, the last if several (A-07-09). */
export async function appointmentInRoom(
  tx: Tx,
  patientId: string,
  branchId: string,
): Promise<AppointmentRow | undefined> {
  const [row] = await tx
    .select()
    .from(appointment)
    .where(
      and(
        eq(appointment.patientId, patientId),
        eq(appointment.branchId, branchId),
        eq(appointment.status, 'in_room'),
      ),
    )
    .orderBy(desc(appointment.startsAt), desc(appointment.id))
    .limit(1);
  return row;
}
