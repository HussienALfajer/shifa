// Who hears of what happens in a clinic (spec A-11b criteria 8, 17, 18, 28; slice A-11b-04): of a turn, the
// account that booked it and every account linked to its chart; of a paper, only those whose file is
// open today. Read in the clinic's transaction: ids alone.
import { appointment, chartLink, onlineBooking, type Tx } from '@shifa/db';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { isInReach } from '../../access/index.ts';
import type { AccountDevice } from '../patient-account/index.ts';
import { appCharts, linksOfChart, openWhy } from '../patients/index.ts';

export interface Follower {
  accountId: string;
  personId: string | null;
  /** The session that booked it online; null when none did. */
  sessionId: string | null;
}

/**
 * The phones that hear of what happens in a clinic: not one that another clinic's reception confirmed
 * (ADR-0069), unless its own session booked the appointment it is about.
 */
export const heardBy = (
  devices: readonly AccountDevice[],
  clinicId: string,
  bookedBy: string | null = null,
): AccountDevice[] => devices.filter((d) => isInReach(d, clinicId) || d.id === bookedBy);

/** By appointment, one line for each account. */
export async function followersOf(
  tx: Tx,
  appointmentIds: readonly string[],
): Promise<ReadonlyMap<string, Follower[]>> {
  const found = new Map<string, Follower[]>();
  if (appointmentIds.length === 0) return found;
  const ids = [...appointmentIds];
  const { accountId, personId } = chartLink;
  const linked = await tx
    .select({ id: appointment.id, accountId, personId })
    .from(appointment)
    .innerJoin(
      chartLink,
      and(eq(chartLink.patientId, appointment.patientId), isNull(chartLink.endedAt)),
    )
    .where(inArray(appointment.id, ids))
    .orderBy(asc(chartLink.createdAt), asc(chartLink.id));
  const booked = await tx
    .select({
      id: onlineBooking.appointmentId,
      accountId: onlineBooking.accountId,
      personId: onlineBooking.personId,
      sessionId: onlineBooking.sessionId,
    })
    .from(onlineBooking)
    .where(inArray(onlineBooking.appointmentId, ids));
  for (const { id, ...link } of linked) {
    const of = found.get(id) ?? [];
    if (of.some((f) => f.accountId === link.accountId)) continue;
    found.set(id, [...of, { ...link, sessionId: null }]);
  }
  for (const { id, ...booking } of booked) {
    const of = found.get(id) ?? [];
    const known = of.find((f) => f.accountId === booking.accountId);
    if (known) known.sessionId = booking.sessionId;
    else found.set(id, [...of, booking]);
  }
  return found;
}

/** The accounts a chart's file is open to on `today` (Damascus). */
export async function readersOf(tx: Tx, patientId: string, today: string): Promise<Follower[]> {
  const chart = (await appCharts(tx, [patientId])).get(patientId);
  if (!chart) return [];
  const open = (await linksOfChart(tx, patientId)).filter((l) => openWhy(l, chart, today) !== null);
  return [...new Map([...open].reverse().map((l) => [l.accountId, l])).values()].map(
    ({ accountId, personId }) => ({ accountId, personId, sessionId: null }),
  );
}
