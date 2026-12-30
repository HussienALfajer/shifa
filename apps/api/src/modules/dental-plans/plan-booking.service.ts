// «حجز من الخطة» (spec B-02a criterion 23; slice B-02-04): the appointments module's PLAN_BOOKING_PORT. A
// treatment is booked while it is accepted and no appointment stands for it; whether one stands is
// the appointment's own state (plan-bookings.ts), so nothing here frees it.
import { Inject, Injectable } from '@nestjs/common';
import { dentalItemBooking, dentalPlanItem, type Tx } from '@shifa/db';
import { inArray } from 'drizzle-orm';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import type { FollowUpWho, PlanBookingPort } from '../appointments/index.ts';
import { chartOfPatient } from '../patients/index.ts';
import { holdPlan } from './plan-access.ts';
import { bookingsOf } from './plan-bookings.ts';
import { conflict, invalid } from './plan-checks.ts';
import { ChartPlans } from './plan-state.ts';

const PATH = 'body.planItemIds';

@Injectable()
export class PlanBookings implements PlanBookingPort {
  constructor(@Inject(CLOCK) private readonly clock: Clock) {}

  async assertBookable(
    tx: Tx,
    { permissions, principal }: FollowUpWho,
    { itemIds, patientId }: { itemIds: readonly string[]; patientId: string },
  ): Promise<void> {
    const plans = await plansOfItems(tx, itemIds);
    if (plans.size < itemIds.length) throw invalid(PATH, 'plan_patient');
    const planIds = [...new Set(plans.values())].sort();
    for (const id of planIds) {
      const row = await holdPlan(tx, id);
      if (row.patientId !== patientId) throw invalid(PATH, 'plan_patient');
      const sees = (['dental.plans.view', 'dental.plans.accept'] as const).some((key) =>
        permissions.holdsIn(principal, key, row.branchId),
      );
      if (!sees) throw new ApiError(403, 'forbidden');
    }
    const chart = await chartOfPatient(tx, patientId);
    if (!chart) throw new Error('a plan without its chart');
    const all = await ChartPlans.read(tx, this.clock, chart);
    const accepted = new Set(
      planIds
        .flatMap((id) => all.of(id).lines)
        .filter((l) => l.state === 'accepted')
        .map((l) => l.id),
    );
    const not = itemIds.filter((id) => !accepted.has(id));
    if (not.length > 0) throw conflict('item_not_accepted', { itemIds: not });
    const bookings = await bookingsOf(tx, planIds);
    const twice = itemIds.filter((id) => bookings.get(id)?.appointment);
    if (twice.length > 0) throw conflict('item_booked', { itemIds: twice });
  }

  async booked(
    tx: Tx,
    { scope: { tenantId, userId } }: FollowUpWho,
    { itemIds, appointmentId }: { itemIds: readonly string[]; appointmentId: string },
  ): Promise<void> {
    const plans = await plansOfItems(tx, itemIds);
    const bookedAt = this.clock.now();
    await tx.insert(dentalItemBooking).values(
      [...plans].map(([itemId, planId]) => ({
        ...{ tenantId, planId, itemId, appointmentId, bookedBy: userId, bookedAt },
      })),
    );
  }
}

async function plansOfItems(tx: Tx, itemIds: readonly string[]): Promise<Map<string, string>> {
  const { id, planId } = dentalPlanItem;
  const rows = await tx
    .select({ id, planId })
    .from(dentalPlanItem)
    .where(inArray(id, [...itemIds]));
  return new Map(rows.map((r) => [r.id, r.planId]));
}
