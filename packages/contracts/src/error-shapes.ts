// Shapes the error envelope carries beside its code (A-01 to A-04), apart from errors.ts to keep
// that file within the length limit. errors.ts re-exports them.
import { z } from 'zod';
import { ClinicDrugState } from './clinical-drug-shapes.ts';
import { BillingCurrency } from './money-shapes.ts';

/**
 * `idle` and `absolute`: a limit ran out. `ended`: the cookie is genuine but its session is gone
 * (ended on another device, by the owner, by the super admin or by a change of password); a
 * session deleted after its limit by an earlier request reads `ended` too. `support_ended`: the
 * support grant behind a support session ended (A-02-05; `supportEnded` says how).
 */
export const SessionEndReason = z
  .enum(['idle', 'absolute', 'ended', 'support_ended'])
  .meta({ id: 'SessionEndReason' });
export type SessionEndReason = z.infer<typeof SessionEndReason>;

/** Who ended a support grant: the super admin, an owner of the clinic, or its expiry. */
export const SupportEndedBy = z.enum(['admin', 'owner', 'expiry']).meta({ id: 'SupportEndedBy' });
export type SupportEndedBy = z.infer<typeof SupportEndedBy>;

/** How a support session's grant ended (A-02 criterion 12): the full page «انتهى دخول الدعم». */
export const SupportEnded = z
  .object({
    endedBy: SupportEndedBy,
    endedAt: z.iso.datetime(),
    /** The owner who ended it («أنهاه المالك: …»); null unless `endedBy` is `owner`. */
    ownerName: z.string().nullable(),
  })
  .meta({ id: 'SupportEnded' });
export type SupportEnded = z.infer<typeof SupportEnded>;

/** Which limit refused an add, its value and the use it was compared with (A-02 criterion 4). */
export const LimitReached = z
  .object({
    /** The limit's catalogue key, e.g. `limits.practitioners`. */
    key: z.string(),
    limit: z.number().int(),
    used: z.number().int(),
  })
  .meta({ id: 'LimitReached' });
export type LimitReached = z.infer<typeof LimitReached>;

/**
 * Why a 403 `forbidden` refused, where a screen explains it (A-07-05): `clinical_toggle_off`, an
 * owner who has not switched clinical reading on for themselves (OD-106). `hide_window_passed`: an
 * attachment's uploader hides it within 24 hours; later a doctor of the patient does (A-07-09).
 */
export const AccessReason = z
  .enum(['clinical_toggle_off', 'hide_window_passed'])
  .meta({ id: 'AccessReason' });
export type AccessReason = z.infer<typeof AccessReason>;

/** Which place of a branch save was archived (with 409 `place_archived`; A-02-06). */
export const PlaceKind = z.enum(['city', 'area']).meta({ id: 'PlaceKind' });
export type PlaceKind = z.infer<typeof PlaceKind>;

/** The clinic drug a new one repeats: with 409 `duplicate_drug` (A-08 criterion 3). */
export const ExistingDrug = z
  .object({ id: z.uuid(), state: ClinicDrugState })
  .meta({ id: 'ExistingDrug' });
export type ExistingDrug = z.infer<typeof ExistingDrug>;

/** What publishing the clinic's page needs (A-11a criterion 42): with 409 `not_ready`. */
export const PublicPageCheckKey = z
  .enum(['doctor_ready', 'branch_address', 'public_phone', 'schedule'])
  .meta({ id: 'PublicPageCheckKey' });
export const PublicPageCheck = z
  .object({ key: PublicPageCheckKey, ok: z.boolean() })
  .meta({ id: 'PublicPageCheck' });
export type PublicPageCheck = z.infer<typeof PublicPageCheck>;

/** Which super admin decided first, and when: with 409 `already_decided` (A-11a criterion 48). */
export const AlreadyDecided = z
  .object({ at: z.iso.datetime(), byName: z.string().nullable() })
  .meta({ id: 'AlreadyDecided' });
export type AlreadyDecided = z.infer<typeof AlreadyDecided>;

/** Which limit of online booking is reached (A-11a criterion 25). */
export const BookingLimitKind = z
  .enum(['same_day', 'clinic', 'account'])
  .meta({ id: 'BookingLimitKind' });
/** The person's own booking with the doctor that day: only of `same_day`, and only to its patient. */
export const BookingLimitOwn = z
  .object({
    appointmentId: z.uuid(),
    startsAt: z.iso.datetime(),
    number: z.int().min(1).nullable(),
    doctorName: z.string(),
  })
  .meta({ id: 'BookingLimitOwn' });
export const BookingLimit = z
  .object({ kind: BookingLimitKind, own: BookingLimitOwn.nullable() })
  .meta({ id: 'BookingLimit' });
export type BookingLimit = z.infer<typeof BookingLimit>;

/** How a request to book ended: with 409 `request_handled` (A-11a criterion 22). */
export const RequestOutcome = z
  .enum(['accepted', 'declined', 'cancelled'])
  .meta({ id: 'RequestOutcome' });
export const RequestHandled = z
  .object({
    outcome: RequestOutcome,
    /** Null when the patient cancelled it. */
    byName: z.string().nullable(),
    at: z.iso.datetime(),
  })
  .meta({ id: 'RequestHandled' });
export type RequestHandled = z.infer<typeof RequestHandled>;

/** Who holds a message task, and since when: with 409 `taken` (A-09 criterion 36). */
export const TaskTaken = z
  .object({ memberId: z.uuid(), name: z.string().nullable(), at: z.iso.datetime() })
  .meta({ id: 'TaskTaken' });
export type TaskTaken = z.infer<typeof TaskTaken>;

/** What became of a patient's reply; `ended`: the visit went on without it. */
export const ReplyOutcome = z
  .enum(['cancelled', 'confirmed', 'kept', 'seen', 'moved', 'arrived', 'ended'])
  .meta({ id: 'ReplyOutcome' });
export type ReplyOutcome = z.infer<typeof ReplyOutcome>;

/** Who dealt with a reply first: with 409 `reply_handled` (A-09-04). */
export const ReplyHandled = z
  .object({
    outcome: ReplyOutcome,
    /** The member as the clinic typed it; null when the patient's next answer closed it. */
    byName: z.string().nullable(),
    at: z.iso.datetime(),
  })
  .meta({ id: 'ReplyHandled' });
export type ReplyHandled = z.infer<typeof ReplyHandled>;

/** Who saved a record last and when: with 409 `stale` (A-03 criterion 28). */
export const StaleChange = z
  .object({
    updatedAt: z.iso.datetime(),
    /** The member's name as the clinic typed it; null when not a member (support, removed). */
    updatedByName: z.string().nullable(),
  })
  .meta({ id: 'StaleChange' });
export type StaleChange = z.infer<typeof StaleChange>;

/**
 * The doctor's shift in another branch that a saved shift overlaps on the same weekday: with 409
 * `shift_overlap` (A-04 criteria 4, 28). Times are wall-clock `HH:mm`; the branch name is the one
 * the clinic typed.
 */
export const ShiftOverlap = z
  .object({
    weekday: z.int().min(0).max(6),
    start: z.string(),
    end: z.string(),
    otherBranchId: z.uuid(),
    otherBranchName: z.string(),
    otherStart: z.string(),
    otherEnd: z.string(),
  })
  .meta({ id: 'ShiftOverlap' });
export type ShiftOverlap = z.infer<typeof ShiftOverlap>;

/** What there is where a kind of consent has no text: with 409 `no_text` (B-02-09). */
export const ConsentOffer = z.enum(['general', 'paper', 'write']).meta({ id: 'ConsentOffer' });

/** A planned record of the chart and the plan that holds it: with 409 `record_held` (B-02-02). */
export const HeldRecord = z
  .object({ recordId: z.uuid(), planId: z.uuid(), planName: z.string() })
  .meta({ id: 'HeldRecord' });
export type HeldRecord = z.infer<typeof HeldRecord>;

/** A plan with an accepted treatment in a currency: with 409 `currency_in_use` (B-02-02). */
export const CurrencyPlan = z
  .object({
    planId: z.uuid(),
    planName: z.string(),
    fileNumber: z.int().min(1),
    branchId: z.uuid(),
    currency: BillingCurrency,
  })
  .meta({ id: 'CurrencyPlan' });
export type CurrencyPlan = z.infer<typeof CurrencyPlan>;

/** Who followed up an answer from the app, and when: with 409 `already_handled` (B-02-04). */
export const AnswerHandled = z
  .object({
    at: z.iso.datetime(),
    /** The member as the clinic typed it; null: no longer one. */
    byName: z.string().nullable(),
  })
  .meta({ id: 'AnswerHandled' });
export type AnswerHandled = z.infer<typeof AnswerHandled>;

/** How a row of «حسابات تحتاج مراجعة» ended: with 409 `ended` (B-02-07); `gone`: its cause was over. */
export const ReviewEndHow = z
  .enum(['charge', 'reduce', 'leave', 'gone'])
  .meta({ id: 'ReviewEndHow' });
export const ReviewEnded = z
  .object({
    how: ReviewEndHow,
    at: z.iso.datetime(),
    /** The member as the clinic typed it; null: no longer one. */
    byName: z.string().nullable(),
  })
  .meta({ id: 'ReviewEnded' });
export type ReviewEnded = z.infer<typeof ReviewEnded>;
