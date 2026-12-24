// The follow-up a doctor means (spec A-09 criteria 9, 39; slice A-09-03; the screen contract's rows
// «متابعات لم تُحجز»): the interval picked in the visit is kept even when nothing is booked, so
// that reception finds who was never booked. After signing too, as booking is; the visit's version
// does not move and the last save wins.
import { z } from 'zod';
import { FollowUpInterval, VisitPlannedFollowUp } from './clinical-shapes.ts';
import { VisitParams } from './clinical-visits.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { CalendarDate } from './patient-input.ts';

/**
 * `interval: null` removes it. `date` belongs to `other`; a usual interval's day is counted from the
 * visit's by the server, and a `date` sent with one is ignored.
 */
export const PlanFollowUpRequest = z
  .strictObject({
    commandId: z.uuid(),
    interval: FollowUpInterval.nullable(),
    date: CalendarDate.optional(),
  })
  .refine((b) => b.interval !== 'other' || b.date !== undefined, { path: ['date'] })
  .meta({ id: 'PlanFollowUpRequest' });
export type PlanFollowUpRequest = z.infer<typeof PlanFollowUpRequest>;

export const PlanFollowUpResult = z
  .object({ plannedFollowUp: VisitPlannedFollowUp.nullable() })
  .meta({ id: 'PlanFollowUpResult' });
export type PlanFollowUpResult = z.infer<typeof PlanFollowUpResult>;

export const clinicalFollowUpPlan = defineContract({
  operationId: 'clinicalFollowUpPlan',
  method: 'PUT',
  path: '/clinical/visits/:id/follow-up',
  summary: 'Keep when the patient should come again, whether it is booked or not',
  // 400 `past`: a date not after the visit's day; 403 another doctor's visit; 409 `command_id_taken`.
  request: { params: VisitParams, body: PlanFollowUpRequest },
  responses: { 200: PlanFollowUpResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
