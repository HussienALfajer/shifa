// How many online bookings stand (spec A-11a criteria 45, 48, 61; slice A-11a-04): what the question
// before a switch-off, a stop of the page or of a doctor names, and the page's own figures. Counts
// alone, read in the clinic's transaction.
import type { OnlineCount } from '@shifa/contracts';
import { appointment, type Tx } from '@shifa/db';
import { and, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import { standing } from './approval.ts';

const ONLINE = inArray(appointment.source, ['web', 'app']);
/** Confirmed by its patient or not. */
const TO_COME = inArray(appointment.status, ['booked', 'confirmed']);

/** Upcoming, of the clinic or of one doctor (in one branch): accepted ones and waiting requests. */
export async function onlineCounts(
  tx: Tx,
  now: Date,
  of: { memberId?: string; branchId?: string } = {},
): Promise<OnlineCount> {
  const [row] = await tx
    .select({
      booked: sql<number>`(count(*) filter (where ${appointment.approval} is distinct from 'waiting'))::int`,
      requests: sql<number>`(count(*) filter (where ${appointment.approval} = 'waiting'))::int`,
    })
    .from(appointment)
    .where(
      and(
        ONLINE,
        TO_COME,
        gt(appointment.endsAt, now),
        of.memberId === undefined ? undefined : eq(appointment.memberId, of.memberId),
        of.branchId === undefined ? undefined : eq(appointment.branchId, of.branchId),
      ),
    );
  return { booked: row?.booked ?? 0, requests: row?.requests ?? 0 };
}

/** Upcoming online appointments, asked moves left out: each is one patient's booking. */
export async function onlineUpcoming(
  tx: Tx,
  now: Date,
  of: { memberId?: string } = {},
): Promise<number> {
  const [row] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(appointment)
    .where(
      and(
        ONLINE,
        isNull(appointment.moveOfId),
        TO_COME,
        gt(appointment.endsAt, now),
        of.memberId === undefined ? undefined : eq(appointment.memberId, of.memberId),
      ),
    );
  return row?.n ?? 0;
}

/**
 * Ever booked online, and how many of them the patient cancelled (criterion 61). A request the clinic
 * never accepted was no booking, so it is in neither.
 */
export async function onlineFigures(
  tx: Tx,
): Promise<{ booked: number; cancelledByPatient: number }> {
  const [row] = await tx
    .select({
      booked: sql<number>`count(*)::int`,
      cancelledByPatient: sql<number>`(count(*) filter (where ${appointment.status} = 'cancelled' and ${appointment.cancelledByKind} = 'patient'))::int`,
    })
    .from(appointment)
    .where(and(ONLINE, isNull(appointment.moveOfId), standing));
  return { booked: row?.booked ?? 0, cancelledByPatient: row?.cancelledByPatient ?? 0 };
}
