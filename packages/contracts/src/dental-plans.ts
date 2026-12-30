// Writing a dental plan, offering it and recording what the patient said (spec B-02a criteria 3–15,
// 24; slice B-02-02; the B-02 screen contract's «The plan» rows).
// * Every write carries a `commandId`: sent again, it answers the plan as it is now. One that
//   changes a plan carries `expectVersion` too (409 `stale`: read it again).
// * A request never says a price. `seen[]` of an offer is what the member saw; a price that moved
//   since answers `stale`, so nothing is offered unseen.
// * Refusals name plans, records and treatments by id, and the plan that holds a record by its name.
import { PLAN_LIMITS, SIGNATURE_BOX, SIGNATURE_POINTS } from '@shifa/dental-plans/kinds';
import { z } from 'zod';
import { RealDate } from './billing-dates.ts';
import { DiscountInput, DiscountReasonCode } from './billing-invoices.ts';
import { PageData } from './clinical-documents.ts';
import { ClinicalChartParams } from './clinical-history.ts';
import { DocumentNumber } from './clinical-prescription-shapes.ts';
import { defineContract } from './define.ts';
import { PlanChoice } from './dental-plan-copy.ts';
import {
  DentalPlan,
  DeskPlan,
  GuardianRelation,
  PatientPlans,
  PlanAnswer,
  PlanDraftPhase,
  PlanTotalDiscount,
} from './dental-plan-shapes.ts';
import { ErrorEnvelope } from './errors.ts';
import { Money } from './money-shapes.ts';
import { PageImages } from './page-images.ts';

export * from './dental-plan-copy.ts';
export * from './dental-plan-paper.ts';
export * from './dental-plan-shapes.ts';

const { phases, items, count } = PLAN_LIMITS;
/** A bridge has at most the teeth of an arch. */
const RECORDS_MAX = 16;
const distinct = (all: readonly unknown[]) => new Set(all).size === all.length;
const recordIds = z.array(z.uuid()).max(RECORDS_MAX).refine(distinct);
const planName = z.string().trim().min(1).max(80);
const write = { commandId: z.uuid(), expectVersion: z.int().min(1) };
const eachOnce = (all: readonly { id: string }[]) => distinct(all.map((i) => i.id));

export const PlanParams = z.object({ id: z.uuid() }).meta({ id: 'PlanParams' });
export const PatientPlansQuery = z
  .object({
    /** Whose prices `treatments[]` has; absent: of the branch the member works in now. */
    branchId: z.uuid().optional(),
  })
  .meta({ id: 'PatientPlansQuery' });
export type PatientPlansQuery = z.infer<typeof PatientPlansQuery>;

export const PlanRecord = z
  .strictObject({ recordIds: recordIds.min(1), serviceId: z.uuid() })
  .meta({ id: 'PlanRecord' });
export const MakePlanRequest = z
  .strictObject({
    commandId: z.uuid(),
    name: planName,
    branchId: z.uuid(),
    /** May be empty: a plan begun from the list. */
    records: z.array(PlanRecord).max(items),
  })
  .meta({ id: 'MakePlanRequest' });
export type MakePlanRequest = z.infer<typeof MakePlanRequest>;

export const PlanItemInput = z
  .strictObject({
    /** Made by the client for a new one, and kept through every offer. */
    id: z.uuid(),
    serviceId: z.uuid(),
    recordIds,
    /** Of one that is not on the chart; on it, the records are counted. */
    count: z.int().min(1).max(count).optional(),
    phase: z
      .int()
      .min(0)
      .max(phases - 1),
    discount: DiscountInput.nullable(),
    choice: PlanChoice.nullable(),
    /** «أعد عرضه على المريض»: ask again what was refused. */
    again: z.boolean().optional(),
  })
  .meta({ id: 'PlanItemInput' });
export type PlanItemInput = z.infer<typeof PlanItemInput>;
export const SavePlanRequest = z
  .strictObject({
    ...write,
    name: planName,
    phases: z
      .array(PlanDraftPhase)
      .min(1)
      .max(phases)
      .refine((all) => distinct(all.flatMap((p) => p.was ?? []))),
    /** All of it that is not accepted, in its order; what is left out leaves the plan. */
    items: z.array(PlanItemInput).max(items).refine(eachOnce),
    /** New ones, shared over what the next offer asks. */
    totalDiscounts: z
      .array(PlanTotalDiscount)
      .max(3)
      .refine((all) => distinct(all.map((d) => d.currency))),
    /** Why a discount goes above the clinic's limit; null within it. */
    discountReasonCode: DiscountReasonCode.nullable(),
  })
  .meta({ id: 'SavePlanRequest' });
export type SavePlanRequest = z.infer<typeof SavePlanRequest>;

export const PlanWriteRequest = z.strictObject(write).meta({ id: 'PlanWriteRequest' });
export type PlanWriteRequest = z.infer<typeof PlanWriteRequest>;

export const SeenPrice = z.strictObject({ id: z.uuid(), net: Money }).meta({ id: 'SeenPrice' });
export const OfferPlanRequest = z
  .strictObject({
    ...write,
    /** Today or up to 365 days on. */
    validUntil: RealDate,
    /** `net` of every treatment that is asked, all choices among them, as it was on the screen. */
    seen: z.array(SeenPrice).max(items).refine(eachOnce),
  })
  .meta({ id: 'OfferPlanRequest' });
export type OfferPlanRequest = z.infer<typeof OfferPlanRequest>;

export const StopPlanRequest = z
  .strictObject({
    ...write,
    /** Absent: the whole plan. */
    items: z.array(z.uuid()).min(1).max(items).refine(distinct).optional(),
    reason: z.string().trim().min(1).max(500),
  })
  .meta({ id: 'StopPlanRequest' });
export type StopPlanRequest = z.infer<typeof StopPlanRequest>;

/** `x, y, x, y…` in a box of 600 × 180. */
export const SignatureStroke = z
  .strictObject({
    points: z
      .array(z.int().min(0).max(SIGNATURE_BOX.width))
      .min(2)
      .max(2_000)
      .refine(
        (p) => p.length % 2 === 0 && p.every((n, i) => i % 2 === 0 || n <= SIGNATURE_BOX.height),
      ),
  })
  .meta({ id: 'SignatureStroke' });
export const PlanSignature = z
  .strictObject({
    strokes: z
      .array(SignatureStroke)
      .min(1)
      .max(60)
      .refine((all) => all.reduce((n, s) => n + s.points.length / 2, 0) <= SIGNATURE_POINTS),
  })
  .meta({ id: 'PlanSignature' });
export type PlanSignature = z.infer<typeof PlanSignature>;
export const PlanGuardianInput = z
  .strictObject({ name: z.string().trim().min(2).max(120), relation: GuardianRelation })
  .meta({ id: 'PlanGuardianInput' });
export const PlanAnswerInput = z
  .strictObject({ id: z.uuid(), answer: PlanAnswer })
  .meta({ id: 'PlanAnswerInput' });
/** By the member who heard or saw it; `app` has its own route. */
export const ClinicAnswerHow = z.enum(['signed', 'spoken']).meta({ id: 'ClinicAnswerHow' });
export const AnswerPlanRequest = z
  .strictObject({
    commandId: z.uuid(),
    offerNumber: DocumentNumber,
    answersVersion: z.int().min(0),
    /** What is said now; the rest stays as it was. */
    items: z.array(PlanAnswerInput).min(1).max(items).refine(eachOnce),
    how: ClinicAnswerHow,
    /** With `signed` alone. */
    signature: PlanSignature.nullable(),
    /** For a patient under 18. */
    guardian: PlanGuardianInput.nullable(),
  })
  .refine((b) => (b.how === 'signed') === (b.signature !== null), { path: ['signature'] })
  .meta({ id: 'AnswerPlanRequest' });
export type AnswerPlanRequest = z.infer<typeof AnswerPlanRequest>;
/** `plan` for who reads the notes, else `desk`; the other is null. */
export const PlanAnswered = z
  .object({ plan: DentalPlan.nullable(), desk: DeskPlan.nullable() })
  .meta({ id: 'PlanAnswered' });
export type PlanAnswered = z.infer<typeof PlanAnswered>;

export const PlanPaperQuery = z
  .object({
    /** The last day it would print; absent: after the clinic's usual length. */
    day: RealDate.optional(),
  })
  .meta({ id: 'PlanPaperQuery' });
export type PlanPaperQuery = z.infer<typeof PlanPaperQuery>;
export const OfferPreview = z
  .object({
    /** Of the kind `dental_offer`, without a number. */
    page: PageData,
    /** Null while the files cannot be read. */
    images: PageImages.nullable(),
  })
  .meta({ id: 'OfferPreview' });
export type OfferPreview = z.infer<typeof OfferPreview>;

// ---- Routes ----

const written = { 200: DentalPlan, 404: ErrorEnvelope, 409: ErrorEnvelope };

export const clinicalPatientPlans = defineContract({
  operationId: 'clinicalPatientPlans',
  method: 'GET',
  path: '/clinical/patients/:id/plans',
  summary:
    'The patient’s dental plans, and what a new one can take (writes one `dental.chart_viewed` audit row)',
  request: { params: ClinicalChartParams, query: PatientPlansQuery },
  responses: { 200: PatientPlans, 404: ErrorEnvelope },
});

export const clinicalPlanMake = defineContract({
  operationId: 'clinicalPlanMake',
  method: 'POST',
  path: '/clinical/patients/:id/plans',
  summary: 'A new draft from planned records of the chart, by a dentist; no visit is needed',
  // 409 `record_held` with `held`, `record_changed` with `recordIds` (ended, no longer planned, or
  // the treatment does not fit), `patient_archived`, `patient_merged`, `command_id_taken`; 400
  // `no_price` (also one switched off); 403 `forbidden`, `feature_unavailable`.
  request: { params: ClinicalChartParams, body: MakePlanRequest },
  responses: { 201: DentalPlan, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalPlanSave = defineContract({
  operationId: 'clinicalPlanSave',
  method: 'PUT',
  path: '/clinical/plans/:id',
  summary: 'Save the whole draft, or the change of what was offered, which stays as it is',
  // 409 `stale`, `record_held`, `record_changed`, `plan_stopped`; 403 `discount_limit` with
  // `limitPct`, `forbidden` (another dentist's: take it over); 400 `no_price`, `choice_size`,
  // `choice_taken`, `item_settled`, `record_needed`, `discount_value`, `reason_required`.
  request: { params: PlanParams, body: SavePlanRequest },
  responses: written,
});

export const clinicalPlanDiscard = defineContract({
  operationId: 'clinicalPlanDiscard',
  method: 'POST',
  path: '/clinical/plans/:id/draft/discard',
  summary: 'Drop the change of an offered plan; the offer stands as it is',
  request: { params: PlanParams, body: PlanWriteRequest },
  responses: written,
});

export const clinicalPlanTakeOver = defineContract({
  operationId: 'clinicalPlanTakeOver',
  method: 'POST',
  path: '/clinical/plans/:id/take-over',
  summary: 'Become the dentist of the plan',
  request: { params: PlanParams, body: PlanWriteRequest },
  responses: written,
});

export const clinicalPlanOffer = defineContract({
  operationId: 'clinicalPlanOffer',
  method: 'POST',
  path: '/clinical/plans/:id/offer',
  summary: 'Offer the plan: a numbered version with its prices, issued as a document',
  // 409 `stale` (also a price that moved since it was seen), `record_ended`, `record_changed`,
  // `service_off` with `itemIds`, `record_held`, `plan_stopped`; 400 `empty_plan`, `range` (the last
  // day), `choice_size`; 403 `discount_limit`; 429 `rate_limited`.
  request: { params: PlanParams, body: OfferPlanRequest },
  responses: { ...written, 429: ErrorEnvelope },
});

export const clinicalPlanStop = defineContract({
  operationId: 'clinicalPlanStop',
  method: 'POST',
  path: '/clinical/plans/:id/stop',
  summary: 'Stop the plan, or take treatments off it, with a reason',
  // 409 `item_done` and `item_charged` (stopped by who may reduce its invoice) with `itemIds`,
  // `plan_stopped`, `stale`; 404 for one that is not in the plan.
  request: { params: PlanParams, body: StopPlanRequest },
  responses: written,
});

export const clinicalPlanPaper = defineContract({
  operationId: 'clinicalPlanPaper',
  method: 'GET',
  path: '/clinical/plans/:id/paper',
  summary: 'The draft as it would be printed if it were offered now (one audit row)',
  // 400 `empty_plan`: nothing would be asked.
  request: { params: PlanParams, query: PlanPaperQuery },
  responses: { 200: OfferPreview, 404: ErrorEnvelope, 409: ErrorEnvelope, 429: ErrorEnvelope },
});

export const billingPlanAnswer = defineContract({
  operationId: 'billingPlanAnswer',
  method: 'POST',
  path: '/billing/plans/:id/answers',
  summary: 'Record what the patient accepts, refuses or has not decided, signed or said',
  // 409 `stale` (another answer came first, or a treatment was taken off or is no longer possible),
  // `offer_changed`, `offer_expired`, `plan_stopped`, `item_done`, `item_charged`, `record_held`,
  // `currency_off`;
  // `held` only for who reads the notes; 400 `one_of_choice`, `guardian_needed`, `signature_short`;
  // 429 `rate_limited`; 503 while files cannot be kept.
  request: { params: PlanParams, body: AnswerPlanRequest },
  responses: {
    200: PlanAnswered,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
    429: ErrorEnvelope,
    503: ErrorEnvelope,
  },
});
