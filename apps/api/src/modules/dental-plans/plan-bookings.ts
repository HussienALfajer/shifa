// Which appointment each treatment of a plan is booked for (spec B-02a criterion 23; slice B-02-04).
// Read from the appointment every time: one that was cancelled, missed or is over frees its
// treatments without a write here, and one that was moved says its new time.
import { dentalItemBooking, type Tx } from '@shifa/db';
import { inArray } from 'drizzle-orm';
import { appointmentsOf } from '../appointments/index.ts';

export interface Standing {
  readonly id: string;
  readonly startsAt: string;
}
export interface ItemBooking {
  readonly appointment: Standing | null;
  /** The start of its last appointment, where the patient did not come and none stands. */
  readonly missedAt: string | null;
}
export const NOT_BOOKED: ItemBooking = { appointment: null, missedAt: null };

const STANDS: readonly string[] = ['booked', 'confirmed', 'waiting', 'in_room'];

/** By the treatment; one never booked is not in it. */
export async function bookingsOf(
  tx: Tx,
  planIds: readonly string[],
): Promise<Map<string, ItemBooking>> {
  if (planIds.length === 0) return new Map();
  const { itemId, appointmentId, planId, id } = dentalItemBooking;
  const rows = await tx
    .select({ itemId, appointmentId })
    .from(dentalItemBooking)
    .where(inArray(planId, [...planIds]))
    .orderBy(id);
  const appointments = await appointmentsOf(
    tx,
    rows.map((r) => r.appointmentId),
  );
  const found = new Map<string, ItemBooking>();
  for (const { itemId: item, appointmentId: of } of rows) {
    const row = appointments.get(of);
    if (!row) throw new Error('a treatment booked for no appointment');
    if (found.get(item)?.appointment) continue;
    const startsAt = row.startsAt.toISOString();
    found.set(item, {
      appointment: STANDS.includes(row.status) ? { id: of, startsAt } : null,
      missedAt: row.status === 'no_show' ? startsAt : null,
    });
  }
  return found;
}
