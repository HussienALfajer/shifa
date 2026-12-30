// The money of dental plans (spec B-02b criteria 9, 12, 13, 16–21; slice B-02-07): «اتفاق تقسيط», the
// plan's account, a stop of what was charged with what it does to the invoices, and «حسابات تحتاج
// مراجعة». No chart, record, diagnosis nor note is in these answers.
// * One amount for each currency everywhere; nothing is converted.
// * Names are null in a support session.
import { PLAN_LIMITS } from '@shifa/dental-plans/kinds';
import { z } from 'zod';
import {
  AmountMinor,
  ExcessAs,
  Invoice,
  InvoiceReduction,
  InvoiceState,
} from './billing-invoices.ts';
import { NextInstallment, PLAN_RULES, PlanInstallmentInput } from './billing-plans.ts';
import { Receipt } from './billing-receipts.ts';
import { ToothNumber } from './clinical-teeth-shapes.ts';
import { defineContract } from './define.ts';
import { AppAnswerPatient } from './dental-plan-desk.ts';
import { DentalPlan, DeskPlan } from './dental-plan-shapes.ts';
import { PlanParams } from './dental-plans.ts';
import { ReviewEnded } from './error-shapes.ts';
import { ErrorEnvelope } from './errors.ts';
import { BillingCurrency, Money, OverdueAmount } from './money-shapes.ts';
import { CalendarDate } from './patient-input.ts';

const Stamp = z.iso.datetime();
const once = (ids: string[]) => new Set(ids).size === ids.length;
const Ids = z.array(z.uuid()).max(PLAN_LIMITS.items).refine(once);
const Reason = z.string().trim().min(1).max(500);

// ---- «اتفاق تقسيط» ----

export const AgreementPart = z
  .strictObject({
    currency: BillingCurrency,
    downPayment: AmountMinor,
    installments: z.array(PlanInstallmentInput).min(1).max(PLAN_RULES.installmentsMax),
  })
  .meta({ id: 'AgreementPart' });
export type AgreementPart = z.infer<typeof AgreementPart>;
export const AgreementRequest = z
  .strictObject({
    commandId: z.uuid(),
    /** The plan's `version`. */
    expectVersion: z.int().min(1),
    itemIds: Ids.min(1),
    /** One for each currency of `itemIds`: a down payment and installments that make its sum. */
    perCurrency: z
      .array(AgreementPart)
      .min(1)
      .max(3)
      .refine((all) => once(all.map((p) => p.currency))),
  })
  .meta({ id: 'AgreementRequest' });
export type AgreementRequest = z.infer<typeof AgreementRequest>;
export const PlanAgreed = z.object({ invoices: z.array(Invoice) }).meta({ id: 'PlanAgreed' });
export type PlanAgreed = z.infer<typeof PlanAgreed>;

// ---- The plan's account ----

export const PlanAccountPart = z
  .object({
    currency: BillingCurrency,
    /** What the patient said yes to, and what was done without it. */
    agreed: Money,
    done: Money,
    /** On its invoices, drafts aside, less the reductions. */
    invoiced: Money,
    paid: Money,
    left: Money,
    /** Paid for what is not done yet. */
    prepaid: Money,
    /** Installments past their day. */
    overdue: OverdueAmount.nullable(),
  })
  .meta({ id: 'PlanAccountPart' });
export const PlanInvoiceKind = z.enum(['visit', 'agreement']).meta({ id: 'PlanInvoiceKind' });
export const PlanInvoice = z
  .object({
    id: z.uuid(),
    /** Null: a draft. */
    number: z.string().nullable(),
    kind: PlanInvoiceKind,
    state: InvoiceState,
    issuedAt: Stamp.nullable(),
    /** The whole invoice's, whatever else is on it. */
    total: Money,
    /** The total less the reductions. */
    due: Money,
    paid: Money,
    balance: Money,
    nextInstallment: NextInstallment.nullable(),
  })
  .meta({ id: 'PlanInvoice' });
export type PlanInvoice = z.infer<typeof PlanInvoice>;
export const PlanAccount = z
  .object({
    planId: z.uuid(),
    /** One for each currency of the plan; none: nothing is agreed, done or charged. */
    parts: z.array(PlanAccountPart),
    /** Oldest first, the drafts last; those voided aside, those all of it was taken off by a reduction too. */
    invoices: z.array(PlanInvoice),
    /** The patient's credit in the clinic, not of this plan alone; in its base currency (B-02-08). */
    patientCredit: Money,
  })
  .meta({ id: 'PlanAccount' });
export type PlanAccount = z.infer<typeof PlanAccount>;

// ---- Stopping what was charged ----

/** What the preview was worked from. */
export const StopVersions = z
  .object({
    plan: z.int().min(1),
    invoices: z.array(
      z.object({ id: z.uuid(), version: z.int().min(0) }).meta({ id: 'StopInvoice' }),
    ),
  })
  .meta({ id: 'StopVersions' });
export type StopVersions = z.infer<typeof StopVersions>;
/** As the preview said them. */
export const StopVersionsInput = z
  .strictObject({
    plan: z.int().min(1),
    invoices: z
      .array(
        z.strictObject({ id: z.uuid(), version: z.int().min(0) }).meta({ id: 'StopInvoiceInput' }),
      )
      .max(PLAN_LIMITS.items * 2),
  })
  .meta({ id: 'StopVersionsInput' });
/** Empty `itemIds`: the whole plan. */
export const StopPreviewRequest = z
  .strictObject({ itemIds: Ids })
  .meta({ id: 'StopPreviewRequest' });
export type StopPreviewRequest = z.infer<typeof StopPreviewRequest>;
/** Of the invoices of one currency that the stop changes. */
export const StopPart = z
  .object({
    currency: BillingCurrency,
    before: Money,
    reduction: Money,
    after: Money,
    paid: Money,
    /** Paid above what stays: goes back to the patient or to their credit. */
    excess: Money,
    left: Money,
  })
  .meta({ id: 'StopPart' });
export const StopScheduleRow = z
  .object({
    invoiceId: z.uuid(),
    /** Null: the down payment. */
    dueDate: CalendarDate.nullable(),
    before: Money,
    after: Money,
  })
  .meta({ id: 'StopScheduleRow' });
export const StopItem = z
  .object({ id: z.uuid(), name: z.string(), teeth: z.array(ToothNumber), amount: Money })
  .meta({ id: 'StopItem' });
export const StopPreview = z
  .object({
    /** Of the treatments that are on an invoice; none: only `cancelled`. */
    parts: z.array(StopPart),
    schedule: z.array(StopScheduleRow),
    /** Taken off their invoices. */
    reduced: z.array(StopItem),
    /** Not charged: nothing but the plan changes. */
    cancelled: z.array(StopItem),
    /** Whether the member may give money back (`billing.refund`); if not, `credit` alone. */
    mayRefund: z.boolean(),
    versions: StopVersions,
  })
  .meta({ id: 'StopPreview' });
export type StopPreview = z.infer<typeof StopPreview>;
export const StopChargedRequest = z
  .strictObject({
    commandId: z.uuid(),
    versions: StopVersionsInput,
    /** Empty: the whole plan. */
    itemIds: Ids,
    reason: Reason,
    /** Null: the preview had no `excess`. */
    excessAs: ExcessAs.nullable(),
  })
  .meta({ id: 'StopChargedRequest' });
export type StopChargedRequest = z.infer<typeof StopChargedRequest>;
export const PlanStoppedCharged = z
  .object({
    /** `plan` for who reads the notes, else `desk`; the other is null. */
    plan: DentalPlan.nullable(),
    desk: DeskPlan.nullable(),
    /** One for each invoice. */
    reductions: z.array(InvoiceReduction),
    /** The money given back or credited, one for each invoice that had more than stays on it. */
    receipts: z.array(Receipt),
  })
  .meta({ id: 'PlanStoppedCharged' });
export type PlanStoppedCharged = z.infer<typeof PlanStoppedCharged>;

// ---- «حسابات تحتاج مراجعة» ----

/**
 * `not_charged`: done and on no invoice. `no_price`: done, and nothing priced fits. `not_done`: on an
 * issued invoice and not done any more. `impossible`: on one, and the tooth can no longer take it.
 */
export const ReviewCause = z
  .enum(['not_charged', 'not_done', 'impossible', 'no_price'])
  .meta({ id: 'ReviewCause' });
export const ReviewAction = z.enum(['charge', 'reduce', 'leave']).meta({ id: 'ReviewAction' });
export const ReviewTreatment = z
  .object({
    /** Null: nothing priced was named. */
    serviceId: z.uuid().nullable(),
    /** As the plan or the price list has it. */
    name: z.string().nullable(),
    teeth: z.array(ToothNumber),
    /** The units the row is about. */
    count: z.int().min(1),
    /** Null: of no plan. */
    planId: z.uuid().nullable(),
    planName: z.string().nullable(),
    doctorName: z.string().nullable(),
  })
  .meta({ id: 'ReviewTreatment' });
export const ReviewInvoice = z
  .object({ id: z.uuid(), number: z.string().nullable(), state: InvoiceState })
  .meta({ id: 'ReviewInvoice' });
export const ReviewRow = z
  .object({
    id: z.uuid(),
    cause: ReviewCause,
    patient: AppAnswerPatient,
    branchId: z.uuid(),
    treatment: ReviewTreatment,
    /** The day it was done or, of a line, taken back. */
    day: CalendarDate,
    /** Null: on none. */
    invoice: ReviewInvoice.nullable(),
    /** What `charge` proposes, or `reduce` takes off, for all its units; null: no price is known. */
    amount: Money.nullable().optional(),
    allowed: z.array(ReviewAction),
  })
  .meta({ id: 'ReviewRow' });
export type ReviewRow = z.infer<typeof ReviewRow>;
export const REVIEWS_MAX = 200;
export const Reviews = z
  .object({
    /** The oldest first. */
    rows: z.array(ReviewRow),
    /** All that wait; more than `rows` when there are more than the list shows. */
    count: z.int().min(0),
  })
  .meta({ id: 'Reviews' });
export type Reviews = z.infer<typeof Reviews>;
export const ReviewsQuery = z
  .object({
    /** Absent: every branch the member works in. */
    branchId: z.uuid().optional(),
  })
  .meta({ id: 'ReviewsQuery' });
export type ReviewsQuery = z.infer<typeof ReviewsQuery>;
/** What the work of a row may be charged as: a priced treatment, counted on this work as `charge` does. */
export const ReviewPrice = z
  .object({
    serviceId: z.uuid(),
    name: z.string(),
    count: z.int().min(1),
    /** Of all `count`: what is agreed with the patient for the row's own treatment, else the list's. */
    amount: Money,
  })
  .meta({ id: 'ReviewPrice' });
export type ReviewPrice = z.infer<typeof ReviewPrice>;
export const ReviewPrices = z.object({ items: z.array(ReviewPrice) }).meta({ id: 'ReviewPrices' });
export type ReviewPrices = z.infer<typeof ReviewPrices>;
export const ReviewParams = z.object({ id: z.uuid() }).meta({ id: 'ReviewParams' });
/** The row's `treatment.count` as it was shown; 409 `stale` when it is of another by now. */
const ShownUnits = z.int().min(1).optional();
/** `price`: of all the row's units, in minor units of `currency`, which is the treatment's. */
const EndByCharge = z.strictObject({
  commandId: z.uuid(),
  how: z.literal('charge'),
  serviceId: z.uuid(),
  price: AmountMinor.refine((s) => s.length <= 12),
  currency: BillingCurrency,
  units: ShownUnits,
});
const EndByReduction = z.strictObject({
  commandId: z.uuid(),
  how: z.literal('reduce'),
  reason: Reason,
  /** Null: nothing was paid above what stays; else 409 `stale`. */
  excessAs: ExcessAs.nullable(),
  /** What `excessAs` was chosen for, in the invoice's currency; 409 `stale` when it is another now. */
  excess: AmountMinor.optional(),
  units: ShownUnits,
});
const EndByLeaving = z.strictObject({
  commandId: z.uuid(),
  how: z.literal('leave'),
  reason: Reason,
});
const endBy = { charge: EndByCharge, reduce: EndByReduction, leave: EndByLeaving } as const;
export type EndReviewRequest =
  | z.infer<typeof EndByCharge>
  | z.infer<typeof EndByReduction>
  | z.infer<typeof EndByLeaving>;
/*
 * On the wire one object, its fields per `how` (checked by the refinement), as `OfflineChange`: the
 * Dart client's generator models no `oneOf`. Parsing yields the typed union above.
 */
export const EndReviewRequest = z
  .strictObject({
    commandId: z.uuid(),
    how: ReviewAction,
    /** With `charge`. */
    serviceId: z.uuid().optional(),
    price: AmountMinor.optional(),
    /** With `price`; 409 `stale` when the treatment is priced in another one now. */
    currency: BillingCurrency.optional(),
    /** With `reduce` and `leave`. */
    reason: Reason.optional(),
    /** With `reduce`. */
    excessAs: ExcessAs.nullable().optional(),
    excess: AmountMinor.optional(),
    units: ShownUnits,
  })
  .superRefine((body, ctx) => {
    const { error } = endBy[body.how].safeParse(body);
    for (const issue of error?.issues ?? []) ctx.addIssue({ ...issue });
  })
  .meta({ id: 'EndReviewRequest' }) as unknown as z.ZodType<EndReviewRequest>;
export const ReviewDone = z
  .object({
    ended: ReviewEnded,
    /** The invoice charged or reduced; null: none. */
    invoice: Invoice.nullable(),
    reduction: InvoiceReduction.nullable(),
    receipt: Receipt.nullable(),
  })
  .meta({ id: 'ReviewDone' });
export type ReviewDone = z.infer<typeof ReviewDone>;

// ---- Routes ----

const failed = { 404: ErrorEnvelope, 409: ErrorEnvelope };

export const billingPlanAgreement = defineContract({
  operationId: 'billingPlanAgreement',
  method: 'POST',
  path: '/billing/plans/:id/agreement',
  summary: 'Charge accepted treatments now, to be paid in installments: one invoice per currency',
  // 400 `does_not_add_up` with `difference`, `past_due_date`; 409 `item_charged` and
  // `item_not_accepted` with `itemIds`, `stale`, `plan_stopped`, `currency_off`, `invoice_full` (more
  // lines in a currency than an invoice holds), `patient_archived`, `command_id_taken`; 403
  // `device_required`.
  request: { params: PlanParams, body: AgreementRequest },
  responses: { 200: PlanAgreed, ...failed },
});

export const billingPlanAccount = defineContract({
  operationId: 'billingPlanAccount',
  method: 'GET',
  path: '/billing/plans/:id/account',
  summary: 'What a plan has agreed, done, charged, paid and left in each currency (one audit row)',
  request: { params: PlanParams },
  responses: { 200: PlanAccount, 404: ErrorEnvelope },
});

export const billingPlanStopPreview = defineContract({
  operationId: 'billingPlanStopPreview',
  method: 'POST',
  path: '/billing/plans/:id/stop/preview',
  summary: 'What stopping treatments would do to the invoices and the installments; writes nothing',
  // 409 `item_done` with `itemIds`, `plan_stopped`, `patient_archived`; 404 also for an item that is
  // not of the plan.
  request: { params: PlanParams, body: StopPreviewRequest },
  responses: { 200: StopPreview, ...failed },
});

export const billingPlanStop = defineContract({
  operationId: 'billingPlanStop',
  method: 'POST',
  path: '/billing/plans/:id/stop',
  summary: 'Stop the plan or take treatments off it, reducing the invoices they are on, in one act',
  // 409 `stale` (a payment or a save came since the preview, or `excessAs` does not fit), `item_done`
  // with `itemIds`, `plan_stopped`, `no_open_session`, `drawer_short`, `no_rate_today`,
  // `patient_archived`, `command_id_taken`; 403 `refund_forbidden`, `device_required`.
  request: { params: PlanParams, body: StopChargedRequest },
  responses: { 200: PlanStoppedCharged, ...failed },
});

export const billingReviews = defineContract({
  operationId: 'billingReviews',
  method: 'GET',
  path: '/billing/reviews',
  summary: '«حسابات تحتاج مراجعة»: treatments whose work and invoice do not agree',
  background: true,
  // 403 `branch_not_held` for a branch the member does not work in.
  request: { query: ReviewsQuery },
  responses: { 200: Reviews },
});

export const billingReviewPrices = defineContract({
  operationId: 'billingReviewPrices',
  method: 'GET',
  path: '/billing/reviews/:id/prices',
  summary: 'What the work of a row may be charged as in its branch, each with its count and amount',
  // 409 `ended` with `reviewEnded`; 403 `forbidden` for a row that `charge` does not end.
  request: { params: ReviewParams },
  responses: { 200: ReviewPrices, ...failed },
});

export const billingReviewEnd = defineContract({
  operationId: 'billingReviewEnd',
  method: 'POST',
  path: '/billing/reviews/:id/end',
  summary: 'End a row: charge the treatment, reduce its invoice, or leave it with a reason',
  // 409 `ended` with `reviewEnded`, `stale`, `no_open_session`, `drawer_short`, `no_rate_today`,
  // `invoice_full`, `patient_archived`, `command_id_taken`; 403 `forbidden` for an end that is not in
  // `allowed`, `refund_forbidden`, `discount_above_limit`, `device_required`; 400 `no_price`.
  request: { params: ReviewParams, body: EndReviewRequest },
  responses: { 200: ReviewDone, ...failed },
});
