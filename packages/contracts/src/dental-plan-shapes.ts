// A dental plan as a member reads it (spec B-02a criteria 4–15, 22, 24; slice B-02-02; the B-02
// screen contract's shared shapes). States are the server's, of the moment it answers.
// * Every money field is absent without `billing.view` in the plan's branch.
// * Totals are a list, one for each currency; there is no field for one of two.
// * `DeskPlan` is reception's: its type has no draft, record, note, reason of a stop nor consent.
import { ANSWERS, ITEM_STATES, PLAN_STATES } from '@shifa/dental-plans/kinds';
import { z } from 'zod';
import { DiscountInput, DiscountReasonCode, InvoiceDiscount } from './billing-invoices.ts';
import { ServicePriceSource } from './billing-services.ts';
import { DocumentNumber } from './clinical-prescription-shapes.ts';
import { PatientAppAccount, Release } from './clinical-release-shapes.ts';
import { MouthArea, ToothDetail, ToothItem, ToothNumber } from './clinical-teeth-shapes.ts';
import { PlanItemConsent } from './dental-consent-shapes.ts';
import { PlanChoice, PlanItemBooking, PlanPhase } from './dental-plan-copy.ts';
import { PlanTreatment, TreatmentPer } from './dental-services.ts';
import { HeldRecord } from './error-shapes.ts';
import { BillingCurrency, Money } from './money-shapes.ts';
import { CalendarDate } from './patient-input.ts';

const Stamp = z.iso.datetime();

export const PlanItemState = z.enum(ITEM_STATES).meta({ id: 'PlanItemState' });
export const PlanState = z.enum(PLAN_STATES).meta({ id: 'PlanState' });
/** `open`: not yet («يفكّر فيه»). */
export const PlanAnswer = z.enum(ANSWERS).meta({ id: 'PlanAnswer' });

/** A phase of what is not offered yet. Accepted treatments go where the phase they were offered in goes. */
export const PlanDraftPhase = z
  .object({
    ...PlanPhase.shape,
    /** Its place in `phases[]` of the plan as it was offered; null: a new one, or never offered. */
    was: z.int().min(0).nullable(),
  })
  .meta({ id: 'PlanDraftPhase' });

export const PlanItemAction = z.enum(['answer', 'stop']).meta({ id: 'PlanItemAction' });
const shown = {
  id: z.uuid(),
  name: z.string(),
  /** Empty: not on a tooth. */
  teeth: z.array(ToothNumber),
  area: MouthArea.nullable(),
  /** Its place in `phases[]`. */
  phase: z.int().min(0),
  choice: PlanChoice.nullable(),
  /** Of a draft of what was offered: `draft` will be asked, `declined` stays refused. */
  state: PlanItemState,
  /** The usual ones. */
  minutes: z.int().min(0),
  /** The appointment that stands for it (B-02-04). */
  appointment: PlanItemBooking.nullable(),
  doneOn: CalendarDate.nullable(),
  /** «أُنجز دون قبول مسجّل»: done though the patient had not said yes (B-02-07). */
  unaccepted: z.boolean(),
};
/** `agreement`: before it was done, in installments. */
export const PlanItemCharged = z
  .object({
    invoiceId: z.uuid(),
    by: z.enum(['visit', 'agreement']).meta({ id: 'PlanItemChargedBy' }),
  })
  .meta({ id: 'PlanItemCharged' });
export const PlanItem = z
  .object({
    ...shown,
    /** The invoice its line is on; null: not charged (B-02-07). */
    charged: PlanItemCharged.nullable(),
    /** Null: it needs none (B-02-09). */
    consent: PlanItemConsent.nullable(),
    serviceId: z.uuid(),
    /** What the patient reads. */
    plain: z.string(),
    /** The planned records it carries out; empty: not on the chart. */
    recordIds: z.array(z.uuid()),
    count: z.int().min(1),
    per: TreatmentPer,
    unitPrice: Money.optional(),
    priceSource: ServicePriceSource.optional(),
    discount: InvoiceDiscount.nullable().optional(),
    /** Its part of the discounts on the total, those of a draft included. */
    part: Money.optional(),
    /** What it costs in the end. */
    net: Money.optional(),
    allowed: z.array(PlanItemAction),
  })
  .meta({ id: 'PlanItem' });
export type PlanItem = z.infer<typeof PlanItem>;

/** Of what counts: one of several choices. `accepted`: what the patient said yes to. */
export const PlanTotal = z
  .object({ currency: BillingCurrency, before: Money, net: Money, accepted: Money })
  .meta({ id: 'PlanTotal' });
/** On the total of a currency; shared over the treatments when offered. */
export const PlanTotalDiscount = z
  .object({ ...DiscountInput.shape, currency: BillingCurrency })
  .meta({ id: 'PlanTotalDiscount' });

/** What is not offered yet, at today's prices: only what the patient has not accepted. */
export const PlanDraft = z
  .object({
    phases: z.array(PlanDraftPhase),
    items: z.array(PlanItem),
    /** Of the whole plan as it would be then, what is accepted already in it. */
    totals: z.array(PlanTotal).optional(),
    totalDiscounts: z.array(PlanTotalDiscount).optional(),
    /** Of a discount above the clinic's limit. */
    discountReasonCode: DiscountReasonCode.nullable(),
  })
  .meta({ id: 'PlanDraft' });
export type PlanDraft = z.infer<typeof PlanDraft>;

export const PlanDentist = z
  .object({
    id: z.uuid(),
    name: z.string(),
    /** False: no longer a dentist here, so another takes the plan over. */
    active: z.boolean(),
  })
  .meta({ id: 'PlanDentist' });
export const PlanOffer = z
  .object({
    number: DocumentNumber,
    offeredAt: Stamp,
    /** The last day, itself included. */
    validUntil: CalendarDate,
    documentId: z.uuid(),
  })
  .meta({ id: 'PlanOffer' });

export const GuardianRelation = z
  .enum(['father', 'mother', 'guardian'])
  .meta({ id: 'GuardianRelation' });
export const PlanGuardian = z
  .object({ name: z.string(), relation: GuardianRelation })
  .meta({ id: 'PlanGuardian' });
/** `app`: by the patient, from B-02-04 on. */
export const AnswerHow = z.enum(['signed', 'spoken', 'app']).meta({ id: 'AnswerHow' });
export const PlanItemAnswer = z
  .object({ id: z.uuid(), answer: PlanAnswer })
  .meta({ id: 'PlanItemAnswer' });
export const PlanAnswerRow = z
  .object({
    at: Stamp,
    offerNumber: DocumentNumber,
    how: AnswerHow,
    /** Who recorded it; null: no longer a member. */
    byName: z.string().nullable(),
    guardian: PlanGuardian.nullable(),
    items: z.array(PlanItemAnswer),
  })
  .meta({ id: 'PlanAnswerRow' });

export const PlanStopped = z
  .object({ at: Stamp, byName: z.string().nullable(), reason: z.string() })
  .meta({ id: 'PlanStopped' });
/**
 * `agree`: an agreement of installments (`billing.charge`). `reduce`: stopping what is on an invoice
 * too (`billing.void`), where `stop` is the dentist's own, of what is on none.
 */
export const PlanAction = z
  .enum(['write', 'offer', 'answer', 'send', 'stop', 'take_over', 'agree', 'reduce'])
  .meta({ id: 'PlanAction' });

/** The plan in the patient's app (criterion 16). `sentOffer` is not the latest: «لم يُرسل الجديد». */
export const PlanRelease = z
  .object({
    ...Release.shape,
    /** The offer the patient has; null: never sent, or taken back. */
    sentOffer: DocumentNumber.nullable(),
    account: PatientAppAccount,
  })
  .meta({ id: 'PlanRelease' });
export type PlanRelease = z.infer<typeof PlanRelease>;

export const DentalPlan = z
  .object({
    id: z.uuid(),
    version: z.int().min(1),
    name: z.string(),
    state: PlanState,
    dentist: PlanDentist,
    branchId: z.uuid(),
    phases: z.array(PlanPhase),
    /** In the order of the plan. */
    items: z.array(PlanItem),
    totals: z.array(PlanTotal).optional(),
    totalDiscounts: z.array(PlanTotalDiscount).optional(),
    discountReasonCode: DiscountReasonCode.nullable(),
    /** The latest; null: never offered. */
    offer: PlanOffer.nullable(),
    answersVersion: z.int().min(0),
    /** A change of what was offered, not offered itself yet. */
    draftOf: PlanDraft.nullable(),
    /** After the last day, without a change: what a new offer would ask, at today's prices. */
    renewal: PlanDraft.nullable(),
    /** Newest first. */
    answers: z.array(PlanAnswerRow),
    app: PlanRelease,
    stopped: PlanStopped.nullable(),
    allowed: z.array(PlanAction),
  })
  .meta({ id: 'DentalPlan' });
export type DentalPlan = z.infer<typeof DentalPlan>;

export const DeskItem = z
  .object({
    ...shown,
    /** Its line is on an invoice: the answer to it is over. */
    charged: z.boolean(),
    net: Money.optional(),
    /** Before its discount and its part of the total's; null without one. */
    before: Money.nullable().optional(),
    /** The last appointment for it that the patient did not come to; null once it is booked again. */
    missedAt: Stamp.nullable(),
  })
  .meta({ id: 'DeskItem' });
/** Who took the last answer, and how. */
export const DeskAnswer = z
  .object({ at: Stamp, how: AnswerHow, byName: z.string().nullable() })
  .meta({ id: 'DeskAnswer' });
export const DeskPlan = z
  .object({
    id: z.uuid(),
    /** What an agreement is asked with. */
    version: z.int().min(1),
    name: z.string(),
    state: PlanState,
    dentistName: z.string(),
    branchId: z.uuid(),
    offerNumber: DocumentNumber,
    /** The offer to print. */
    documentId: z.uuid(),
    answersVersion: z.int().min(0),
    /** Null: not answered yet. */
    answered: DeskAnswer.nullable(),
    /** The dentist to book with; null: no longer one here. */
    dentistMemberId: z.uuid().nullable(),
    validUntil: CalendarDate,
    phases: z.array(PlanPhase),
    items: z.array(DeskItem),
    totals: z.array(PlanTotal).optional(),
    /** `agree` and `reduce` alone. */
    allowed: z.array(PlanAction),
  })
  .meta({ id: 'DeskPlan' });
export type DeskPlan = z.infer<typeof DeskPlan>;

/** A planned record no plan holds, or the units of a planned bridge. */
export const FreeRecord = z
  .object({
    recordIds: z.array(z.uuid()),
    item: ToothItem,
    detail: ToothDetail.nullable(),
    teeth: z.array(ToothNumber),
    area: MouthArea.nullable(),
    /** The treatments that fit, the member's last choice first; empty: «لا علاج مسعّر لهذا». */
    serviceIds: z.array(z.uuid()),
  })
  .meta({ id: 'FreeRecord' });
export type FreeRecord = z.infer<typeof FreeRecord>;
export const PatientPlans = z
  .object({
    /** Those not over first, then the newest. */
    plans: z.array(DentalPlan),
    treatments: z.array(PlanTreatment),
    free: z.array(FreeRecord),
    held: z.array(HeldRecord),
    /** Whether the member may make a plan here. */
    mayWrite: z.boolean(),
  })
  .meta({ id: 'PatientPlans' });
export type PatientPlans = z.infer<typeof PatientPlans>;
