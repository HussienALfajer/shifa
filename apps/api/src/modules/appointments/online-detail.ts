// What a clinic reads of an online booking beside the appointment (spec A-11a criteria 20, 34, 36;
// slice A-11a-04): for whom it was booked and who booked it, the fee as the patient saw it, and the
// chart that the one it made looks like.
import type { AppointmentOnline, Fee, SimilarChart } from '@shifa/contracts';
import { chartLink, onlineBooking, type ShownFee, type Tx } from '@shifa/db';
import { and, eq, isNull } from 'drizzle-orm';
import type { PermissionCheck, Principal, RequestScope } from '../../access/index.ts';
import { chartVisibility, similarCharts } from '../patients/index.ts';
import type { AppointmentRow } from './appointment-store.ts';
import { rolesIn } from './booking-access.ts';
import { noShowCounts } from './queue-facts.ts';

/** The stored fee as an answer carries it: whole minor units, as a string. */
export const feeView = (fee: ShownFee): Fee =>
  fee.kind === 'service' &&
  fee.name !== undefined &&
  fee.amount !== undefined &&
  fee.currency !== undefined
    ? {
        kind: 'service',
        name: fee.name,
        amount: String(fee.amount),
        currency: fee.currency as Extract<Fee, { kind: 'service' }>['currency'],
      }
    : { kind: 'at_clinic' };

/** `named`: false in a support session, which reads no name. Null unless booked online. */
export async function onlineOf(
  tx: Tx,
  row: AppointmentRow,
  { named }: { named: boolean },
): Promise<AppointmentOnline | null> {
  if (row.source !== 'web' && row.source !== 'app') return null;
  // A move asked for is told of by the appointment it would move.
  const [found] = await tx
    .select()
    .from(onlineBooking)
    .where(eq(onlineBooking.appointmentId, row.moveOfId ?? row.id));
  if (!found) return null;
  // The account is linked to a chart only where its proven phone is the chart's.
  const [link] = await tx
    .select({ id: chartLink.id })
    .from(chartLink)
    .where(
      and(
        eq(chartLink.accountId, found.accountId),
        eq(chartLink.personId, found.personId),
        eq(chartLink.patientId, row.patientId),
        isNull(chartLink.endedAt),
      ),
    );
  return {
    bookedFor: found.forSelf ? 'self' : 'family',
    bookerName: named ? found.bookerName : null,
    phoneVerified: link !== undefined,
    shownFee: feeView(found.shownFee),
  };
}

/**
 * «ملف مشابه» (spec A-11a criterion 40): the charts of these that look like another and nobody has
 * said, for a member who answers requests in the branch and may see both; none for anyone else.
 */
export async function similarSeen(
  tx: Tx,
  who: { scope: RequestScope; permissions: PermissionCheck; principal: Principal },
  branchId: string,
  patientIds: readonly string[],
): Promise<Map<string, SimilarChart>> {
  const { permissions, principal, scope } = who;
  const { here } = permissions.rolesGranting(principal, 'booking.requests.decide', branchId);
  if (here.length === 0 || patientIds.length === 0) return new Map();
  const { visible } = await chartVisibility(tx, scope, rolesIn(principal, branchId));
  return similarByChart(tx, patientIds, visible);
}

/** The chart each new online chart looks like, where nobody has said and `visible` shows it. */
export async function similarByChart(
  tx: Tx,
  patientIds: readonly string[],
  visible: (ids: readonly string[]) => Promise<Set<string>>,
): Promise<Map<string, SimilarChart>> {
  const found = await similarCharts(tx, patientIds);
  const ids = [...found.values()].map((s) => s.patientId);
  if (ids.length === 0) return new Map();
  const shown = await visible(ids);
  const noShows = await noShowCounts(tx, ids);
  return new Map(
    [...found]
      .filter(([, s]) => shown.has(s.patientId))
      .map(([id, s]) => [id, { ...s, noShows: noShows.get(s.patientId) ?? 0 }]),
  );
}
