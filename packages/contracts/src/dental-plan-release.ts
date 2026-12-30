// «في تطبيق المريض» of a dental plan (spec B-02a criterion 16; slice B-02-04): the responsible
// dentist looks at what the patient would get, sends the latest offer and takes it back. A new offer
// is not sent by itself: the app keeps the one it has, which can no longer be answered.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { PlanCopy } from './dental-plan-copy.ts';
import { PlanRelease } from './dental-plan-shapes.ts';
import { PlanParams } from './dental-plans.ts';
import { ErrorEnvelope } from './errors.ts';

/** `expectVersion` is of the plan's release, 0 when it was never sent. */
const send = {
  commandId: z.uuid(),
  expectVersion: z.int().min(0),
  /** The offer that was looked at. */
  offerNumber: z.string().min(1).max(20),
};
export const SendPlanRequest = z.strictObject(send).meta({ id: 'SendPlanRequest' });
export type SendPlanRequest = z.infer<typeof SendPlanRequest>;
export const WithdrawPlanRequest = z
  .strictObject({ commandId: z.uuid(), expectVersion: z.int().min(1) })
  .meta({ id: 'WithdrawPlanRequest' });
export type WithdrawPlanRequest = z.infer<typeof WithdrawPlanRequest>;

const written = { 200: PlanRelease, 404: ErrorEnvelope, 409: ErrorEnvelope };

export const clinicalPlanReleasePreview = defineContract({
  operationId: 'clinicalPlanReleasePreview',
  method: 'GET',
  path: '/clinical/plans/:id/release/preview',
  summary: 'The latest offer as the patient would read it (one audit row); nothing is sent',
  // 409 `not_offered`, `offer_expired`, `plan_stopped`, `patient_archived`; 403 `forbidden`: another
  // dentist's plan.
  request: { params: PlanParams },
  responses: { 200: PlanCopy, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalPlanSend = defineContract({
  operationId: 'clinicalPlanSend',
  method: 'PUT',
  path: '/clinical/plans/:id/release',
  summary: 'Send the latest offer to the patient’s app',
  // 409 `not_offered`, `offer_changed` (a newer one was offered since it was looked at),
  // `offer_expired`, `plan_stopped`, `patient_archived`, `stale`, `command_id_taken`; 403
  // `forbidden`: another dentist's plan.
  request: { params: PlanParams, body: SendPlanRequest },
  responses: written,
});

export const clinicalPlanWithdraw = defineContract({
  operationId: 'clinicalPlanWithdraw',
  method: 'POST',
  path: '/clinical/plans/:id/release/withdraw',
  summary: 'Take the plan back from the patient’s app; what was answered stays',
  // 409 `stale` (also when it is not shown), `command_id_taken`.
  request: { params: PlanParams, body: WithdrawPlanRequest },
  responses: written,
});
