// Whether an agreement charged a service before the visit that does it (spec B-02b criteria 2, 14;
// slice B-02-08): the visit's type then puts no second line for it on the invoice.
import {
  dentalCharge,
  dentalDone,
  dentalOfferItem,
  dentalPlan,
  dentalPlanItem,
  dentalReview,
  type Tx,
  visit,
} from '@shifa/db';
import { and, eq, inArray, isNull, notExists, or } from 'drizzle-orm';
import type { PatientVisit } from '../billing/index.ts';

export async function chargedAhead(
  tx: Tx,
  { patientId, visitId, appointmentId }: PatientVisit,
  serviceId: string,
): Promise<boolean> {
  const agreed = await tx
    .select({
      id: dentalPlanItem.id,
      doneOn: dentalPlanItem.doneOn,
      cancelledAt: dentalPlanItem.cancelledAt,
      stoppedAt: dentalPlan.stoppedAt,
    })
    .from(dentalCharge)
    .innerJoin(dentalPlanItem, eq(dentalPlanItem.id, dentalCharge.planItemId))
    .innerJoin(dentalPlan, eq(dentalPlan.id, dentalPlanItem.planId))
    .innerJoin(dentalOfferItem, eq(dentalOfferItem.id, dentalPlanItem.offerItemId))
    .where(
      and(
        eq(dentalPlan.patientId, patientId),
        eq(dentalCharge.by, 'agreement'),
        isNull(dentalCharge.endedAt),
        eq(dentalOfferItem.serviceId, serviceId),
        // Not one that will never be done, whatever becomes of its charge.
        notExists(
          tx
            .select({ id: dentalReview.id })
            .from(dentalReview)
            .where(
              and(
                eq(dentalReview.chargeId, dentalCharge.id),
                eq(dentalReview.cause, 'impossible'),
                or(isNull(dentalReview.endedAt), eq(dentalReview.endedHow, 'leave')),
              ),
            ),
        ),
      ),
    );
  const waits = (i: (typeof agreed)[number]) =>
    i.doneOn === null && i.cancelledAt === null && i.stoppedAt === null;
  if (agreed.some(waits)) return true;
  if (agreed.length === 0) return false;
  const here = or(
    visitId === null ? undefined : eq(visit.id, visitId),
    appointmentId === null ? undefined : eq(visit.appointmentId, appointmentId),
  );
  if (!here) return false;
  const itemIds = agreed.map((i) => i.id);
  const [done] = await tx
    .select({ id: dentalDone.id })
    .from(dentalDone)
    .innerJoin(visit, eq(visit.id, dentalDone.visitId))
    .where(and(here, inArray(dentalDone.planItemId, itemIds), isNull(dentalDone.undoneAt)))
    .limit(1);
  return done !== undefined;
}
