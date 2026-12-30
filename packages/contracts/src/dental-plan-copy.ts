// The plan as its patient gets it (spec B-02a criteria 16 to 20; slice B-02-04): the offer that was
// sent, in ready words, with what became of each treatment. It holds no record, note, diagnosis,
// reason, consent nor the name of who recorded an answer, and nothing of an offer that was not sent.
// * The prices are those of the offer that was sent; only the states, a booking and «أُنجز» move.
// * A clinic's preview and the app's paper are the same shape: `mayAnswer` is then of a holder.
// * Kept free of errors.ts, which carries it with a refused answer.
import { z } from 'zod';
import { DocumentNumber } from './clinical-prescription-shapes.ts';
import { ToothNumber } from './clinical-teeth-shapes.ts';
import { BillingCurrency, Money } from './money-shapes.ts';
import { CalendarDate } from './patient-input.ts';

const Stamp = z.iso.datetime();

/** Null: named by its place, «المرحلة الأولى». */
export const PlanPhase = z
  .object({ name: z.string().trim().min(1).max(80).nullable() })
  .meta({ id: 'PlanPhase' });
/** One of several treatments for one place, of which one is taken. */
export const PlanChoice = z
  .object({ groupId: z.uuid(), recommended: z.boolean() })
  .meta({ id: 'PlanChoice' });
/** The standing appointment a treatment is booked for; none once it is cancelled, missed or over. */
export const PlanItemBooking = z
  .object({ id: z.uuid(), startsAt: Stamp })
  .meta({ id: 'PlanItemBooking' });

export const PlanCopyTooth = z
  .object({
    tooth: ToothNumber,
    /** «ضرس تحت، يمينك». */
    words: z.string(),
  })
  .meta({ id: 'PlanCopyTooth' });
/** Against the offers sent before this one. */
export const PlanCopyMarkKind = z.enum(['new', 'price_changed']).meta({ id: 'PlanCopyMarkKind' });
export const PlanCopyMark = z
  .object({
    kind: PlanCopyMarkKind,
    /** What it cost in the last offer that was sent; null of a new one. */
    was: Money.nullable(),
  })
  .meta({ id: 'PlanCopyMark' });
/** `cancelled`: the clinic took it off, or it is no longer possible. */
export const PlanCopyItemState = z
  .enum(['offered', 'accepted', 'declined', 'expired', 'done', 'cancelled'])
  .meta({ id: 'PlanCopyItemState' });

export const PlanCopyItem = z
  .object({
    id: z.uuid(),
    /** «حشوة بيضاء»: what the patient reads first. */
    plain: z.string(),
    /** The clinic's name for it. */
    name: z.string(),
    /** Empty: not on a tooth. */
    teeth: z.array(PlanCopyTooth),
    /** «الفم كله», «الفك العلوي»; null on teeth. */
    place: z.string().nullable(),
    /** Its place in `phases[]`. */
    phase: z.int().min(0),
    /** What it costs in the end. */
    net: Money,
    /** Before the discount; null without one. */
    before: Money.nullable(),
    choice: PlanChoice.nullable(),
    state: PlanCopyItemState,
    doneOn: CalendarDate.nullable(),
    /** It is on an invoice: the answer to it is over. */
    charged: z.boolean(),
    mark: PlanCopyMark.nullable(),
    appointment: PlanItemBooking.nullable(),
    /** This treatment may be answered, or answered again, now. */
    mayAnswer: z.boolean(),
  })
  .meta({ id: 'PlanCopyItem' });

/** Of what counts: one of several choices. */
export const PlanCopyTotal = z
  .object({
    currency: BillingCurrency,
    net: Money,
    /** What was accepted, done ones too. */
    accepted: Money,
    /** What still waits for an answer. */
    waiting: Money,
  })
  .meta({ id: 'PlanCopyTotal' });

export const PlanCopyState = z
  .enum(['open', 'answered', 'completed', 'expired', 'newer_not_sent', 'stopped'])
  .meta({ id: 'PlanCopyState' });
/**
 * `other_adult`: a file read by its patient's consent. `guardian_needed`: a holder under 18.
 * `phone_unproven`: a phone that only a clinic confirmed. `call_clinic`: the clinic's account is
 * suspended, so nobody there would read the answer.
 */
export const PlanCopyWhyNot = z
  .enum([
    'other_adult',
    'guardian_needed',
    'phone_unproven',
    'call_clinic',
    'expired',
    'newer_not_sent',
    'stopped',
  ])
  .meta({ id: 'PlanCopyWhyNot' });

export const PlanCopy = z
  .object({
    offerNumber: DocumentNumber,
    /** Sent back with an answer. */
    answersVersion: z.int().min(0),
    clinicName: z.string(),
    doctorName: z.string(),
    /** The last day, itself included. */
    validUntil: CalendarDate,
    phases: z.array(PlanPhase),
    items: z.array(PlanCopyItem),
    totals: z.array(PlanCopyTotal),
    /** An earlier offer of this plan was sent before: «هذا أحدث عرض من طبيبك». */
    again: z.boolean(),
    state: PlanCopyState,
    mayAnswer: z.boolean(),
    /**
     * Null when `mayAnswer`, of a completed plan, and of one with nothing left to say because it is on
     * an invoice: the clinic is asked then.
     */
    whyNot: PlanCopyWhyNot.nullable(),
  })
  .meta({ id: 'PlanCopy' });
export type PlanCopy = z.infer<typeof PlanCopy>;
