// «موعد متابعة» (spec A-07 criterion 18; slice A-07-06): the appointments booked from a visit. The
// booking is A-04's own, with its rules and permissions; this module is asked, inside the booking's
// transaction, whether the visit is the member's own and of the same patient, and records the
// appointment on it. Booking never moves the visit's version, so it works after signing too.
import { Inject, Injectable } from '@nestjs/common';
import type { BundleFollowUp, FollowUpInterval, VisitFollowUp } from '@shifa/contracts';
import { type Tx, visitFollowUp } from '@shifa/db';
import { desc, eq } from 'drizzle-orm';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { type FollowUpPort, findAppointment } from '../appointments/index.ts';
import { addDays, appointmentBranch, wallClockOf } from '../scheduling/index.ts';
import { bookable, type ClinicalWho, readable } from './visit-access.ts';
import { auditVisit, lockVisit, type VisitRow } from './visit-store.ts';

/** `day` (`YYYY-MM-DD`) `months` later, on the month's last day when it is shorter. */
function addMonths(day: string, months: number): string {
  const [y = 0, m = 1, d = 1] = day.split('-').map(Number);
  const last = new Date(Date.UTC(y, m + months, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
}

/** The usual intervals, each to its day after the visit's. */
const AFTER = {
  '1w': (day: string) => addDays(day, 7),
  '2w': (day: string) => addDays(day, 14),
  '1m': (day: string) => addMonths(day, 1),
  '3m': (day: string) => addMonths(day, 3),
} as const satisfies Record<BundleFollowUp, (day: string) => string>;
const USUAL = ['1w', '2w', '1m', '3m'] as const;

/** The day a usual interval after the visit's. */
export const dayAfter = (visitDay: string, interval: BundleFollowUp): string =>
  AFTER[interval](visitDay);

/** Which of the usual intervals `date` is after the visit's day. */
export const intervalOf = (visitDay: string, date: string): FollowUpInterval =>
  USUAL.find((interval) => dayAfter(visitDay, interval) === date) ?? 'other';

/** Whether anything was booked from the visit. */
export async function hasFollowUp(tx: Tx, visitId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: visitFollowUp.id })
    .from(visitFollowUp)
    .where(eq(visitFollowUp.visitId, visitId))
    .limit(1);
  return row !== undefined;
}

/** The appointment booked last from the visit, as it stands now. */
export async function followUpOf(
  tx: Tx,
  row: Pick<VisitRow, 'id' | 'createdAt'>,
  timeZone: string,
): Promise<VisitFollowUp | null> {
  const [booking] = await tx
    .select({ appointmentId: visitFollowUp.appointmentId })
    .from(visitFollowUp)
    .where(eq(visitFollowUp.visitId, row.id))
    .orderBy(desc(visitFollowUp.bookedAt), desc(visitFollowUp.id))
    .limit(1);
  const last = booking && (await findAppointment(tx, booking.appointmentId));
  if (!last) return null;
  const zone = (await appointmentBranch(tx, last.branchId))?.timeZone ?? timeZone;
  const { date } = wallClockOf(last.startsAt, zone);
  return {
    interval: intervalOf(wallClockOf(row.createdAt, timeZone).date, date),
    date,
    appointment: { id: last.id, startsAt: last.startsAt.toISOString(), state: last.status },
  };
}

@Injectable()
export class FollowUps implements FollowUpPort {
  constructor(@Inject(CLOCK) private readonly clock: Clock) {}

  async assertBookable(
    tx: Tx,
    who: ClinicalWho,
    { visitId, patientId }: { visitId: string; patientId: string },
  ): Promise<void> {
    // Held until the booking is written, so an empty draft is not deleted under it.
    const visit = await readable(tx, who, await lockVisit(tx, visitId));
    if (!bookable(who, visit)) throw new ApiError(403, 'forbidden');
    if (visit.row.patientId !== patientId) {
      throw new RequestValidationError([
        { path: 'body.followUpOfVisitId', code: 'custom', reason: 'follow_up_patient' },
      ]);
    }
  }

  async booked(
    tx: Tx,
    { scope }: ClinicalWho,
    { visitId, appointmentId }: { visitId: string; appointmentId: string },
    requestId: string,
  ): Promise<void> {
    const { tenantId, userId } = scope;
    const at = this.clock.now();
    await tx
      .insert(visitFollowUp)
      .values({ tenantId, visitId, appointmentId, bookedBy: userId, bookedAt: at });
    const actor = { tenantId, userId, requestId, at };
    await auditVisit(tx, actor, 'clinical.follow_up_booked', visitId, { appointmentId });
  }
}
