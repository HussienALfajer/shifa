// The one error envelope and the central error-code catalogue (ADR-0013), shared by the API,
// the web apps and the patient app. Codes are stable: clients translate them, never `message`.
import { z } from 'zod';
import { AppointmentStatus } from './appointment-status.ts';
import { CurrencyLockReason, Invoice, InvoiceState } from './billing-invoices.ts';
import { RatesNow } from './billing-rate-shapes.ts';
import { RefundCap } from './billing-receipts.ts';
import { VisitConflict, VisitSection } from './clinical-shapes.ts';
import { VitalOutsideLimits } from './clinical-vital-shapes.ts';
import {
  AccessReason,
  ExistingDrug,
  LimitReached,
  PlaceKind,
  SessionEndReason,
  ShiftOverlap,
  StaleChange,
  SupportEnded,
} from './error-shapes.ts';
import { BillingCurrency, Money } from './money-shapes.ts';
import { DuplicateCandidate } from './patient-card.ts';
import { QueueCall, QueueCard } from './queue-card.ts';

/** Every error code the API answers with. Add codes; never rename or reuse one. */
export const ErrorCode = z
  .enum([
    'bad_request',
    'validation_failed',
    'unauthorized',
    'forbidden',
    'not_found',
    'method_not_allowed',
    'not_acceptable',
    'request_timeout',
    'conflict',
    'payload_too_large',
    'uri_too_long',
    'unsupported_media_type',
    'unprocessable_entity',
    'too_many_requests',
    'internal_error',
    'service_unavailable',
    // identity (A-01-02)
    'invalid_credentials',
    'phone_locked',
    'ip_blocked',
    'session_expired',
    // setup links and MFA (A-01-03)
    'link_invalid',
    'password_too_short',
    'password_common',
    'password_contains_phone',
    'mfa_enrolment_required',
    'mfa_challenge_required',
    'mfa_locked',
    'invalid_code',
    'clock_skew',
    'owner_setup_pending',
    // team and invitations (A-01-04)
    'last_owner',
    'phone_in_team',
    'account_shared',
    'permission_not_sensitive',
    // branches (A-01-05)
    'last_branch',
    'branch_archived',
    // clinic switcher (A-01-05)
    'clinic_suspended',
    'no_clinic',
    'branch_not_held',
    // account API gaps (A-01-09)
    'password_unchanged',
    'branch_required',
    'owner_mfa_platform',
    'mfa_already_enrolled',
    'mfa_not_started',
    'mfa_not_owed',
    'mfa_not_enrolled',
    'owner_role_protected',
    // account and platform API gaps (A-01-11)
    'owner_account_exists',
    // team and branch API gaps (A-01-12)
    'member_deactivated',
    'member_not_deactivated',
    'member_account_exists',
    'self_action',
    'invitation_other_phone',
    'branch_not_archived',
    // limits, gates (A-02-03)
    'limit_reached',
    'feature_unavailable',
    // settings cascade (A-02-04)
    'setting_locked',
    'setting_not_lockable',
    // support access (A-02-05)
    'support_active',
    'support_ended',
    'support_read_only',
    // cities and areas (A-02-06)
    'place_name_taken',
    'place_archived',
    'place_not_archived',
    // announcements (A-02-07)
    'announcement_link',
    'announcement_ended',
    // patients (A-03-02)
    'previous_file_number_taken',
    'patient_id_taken',
    'patient_archived',
    'patient_not_archived',
    'patient_merged',
    'stale',
    // patient search (A-03-03)
    'rate_limited',
    // duplicates, treating doctors (A-03-04)
    'possible_duplicate',
    'doctor_not_member',
    // custom field definitions (A-03-05)
    'searchable_limit',
    'type_fixed',
    // custom field values (A-03-06)
    'field_not_editable',
    // merge (A-03-08)
    'patient_not_active',
    // scheduling setup: rooms and appointment types (A-04-02)
    'name_taken',
    'types_exist',
    'already_archived',
    'not_archived',
    'order_changed',
    // working hours and exceptions (A-04-03)
    'shift_overlap',
    'exception_overlap',
    'exception_past',
    // booking (A-04-04)
    'slot_taken',
    'outside_hours',
    'shift_full',
    'overbook_limit',
    'appointment_id_taken',
    // the appointment's lifecycle (A-04-05)
    'appointment_cancelled',
    'appointment_past',
    // the queue and reception day (A-05-02)
    'invalid_transition',
    'not_today',
    'outside_arrival_window',
    'device_mismatch',
    // a reception write from a session with no registered device (A-05-13, OD-180)
    'device_required',
    'label_taken',
    'command_id_taken',
    // walk-ins (A-05-03): the doctor's shift is not live now (or ended before saving)
    'no_shift_now',
    // calls (A-05-04): another device called first; nobody to call or recall; the shift closed
    // for calls; an undo too late or after a change; a recall within 10 s of the last call
    'already_called',
    'nobody_waiting',
    'nobody_in_room',
    'occurrence_not_live',
    'undo_expired',
    'recall_too_soon',
    // realtime (A-05-05): the server runs without Centrifugo; clients poll
    'realtime_unavailable',
    // waiting-room screens (A-05-06): a wrong, expired or locked pairing code; a revoked screen's
    // token; a test of a screen that is not reached now
    'code_invalid',
    'code_expired',
    'code_locked',
    'screen_revoked',
    'screen_offline',
    // tickets and the public QR read (A-05-07): a reprint of an entry that left the queue; a
    // ticket link past its branch day; an offline ticket's link not yet synced
    'not_waiting',
    'expired',
    'not_synced',
    // offline reception's pull (A-05-08): a cursor of another day, branch or clinic, or older
    // than the changes kept; the device takes a fresh snapshot
    'cursor_too_old',
    // offline reception's upload (A-05-09): more commands than one request takes; the client
    // sends them in chunks
    'batch_too_large',
    'base_locked',
    // exchange rates (A-06-03): a change over the clinic's confirmation limit not yet confirmed;
    // ending a branch rate where none is in force
    'large_change',
    'no_branch_override',
    // the price list (A-06-04a): a code another service of the clinic has
    'code_taken',
    // invoices (A-06-04b): a write only a draft takes; the currency fixed by a payment or a
    // deposit; no rate in force today to convert with; a discount above the clinic's limit without
    // `billing.discount.above_limit`; an issue with no line; a void before the payments are
    // refunded or credited; a doctor's lab cost on their own line; a write to a voided invoice
    'not_draft',
    'currency_locked',
    'no_rate_today',
    'discount_above_limit',
    'empty_invoice',
    'has_payments',
    'own_line',
    'voided',
    // cash sessions (A-06-05): a second open session of the member in the branch; the open one
    // is past its branch day; a movement or count on a session that is not open; a deposit or
    // adjustment above what the drawer holds (the figure is not given); a count saved twice; an
    // approver's own session; an approval of a session not awaiting one; a Z report before the
    // count; a reminder of a session that is not left open; a currency turned off while an open
    // session holds it
    'session_already_open',
    'previous_not_closed',
    'session_not_open',
    'exceeds_drawer',
    'already_counted',
    'own_session',
    'not_awaiting',
    'not_closed',
    'not_not_closed',
    'currency_in_open_session',
    // receipts and payments (A-06-06): no open own session in the branch; the own session awaits
    // approval of its difference; the own session is open past its branch day; an invoice that is
    // a draft, voided or paid; an over-payment with neither change nor credit chosen; rates
    // entered since the dialog read them
    'no_open_session',
    'session_awaiting_approval',
    'session_past_day',
    'invoice_not_payable',
    'overpaid_choose',
    'rates_changed',
    // deposits, credit, refunds and plans (A-06-07): a refund above what may still be given back
    // (with `cap`); a plan on an invoice that is not issued or partly paid; a plan edit changing a
    // paid installment or the paid down payment; a payment spending more credit than the patient
    // holds
    'refund_exceeds_paid',
    'not_issued',
    'paid_installment_locked',
    'no_credit',
    // the visit's note (A-07-02): sections saved over by another device (with `conflicts`); a
    // write only a draft visit takes
    'stale_visit',
    'visit_signed',
    // vitals (A-07-03): values outside the plausible limits (with `fields`)
    'vital_implausible',
    // diagnoses (A-07-04): the same one twice in a visit, or the visit full; the curated list not
    // live for clinics; a doctor's favourites full
    'duplicate_diagnosis',
    'diagnosis_limit',
    'list_hidden',
    'favourite_limit',
    // the platform's clinical lists (A-07-04): a version's review recorded already, or missing
    'already_reviewed',
    'not_reviewed',
    // the chart's history (A-07-05): an active allergy to the same agent; «لا حساسية معروفة»
    // with an active allergy; a confirmation of what the clinic recorded itself
    'duplicate_agent',
    'allergies_recorded',
    'not_self_reported',
    // services, copying and phrases (A-07-06): nothing to copy from an earlier visit; a service
    // of an invoice that is issued; an invoice with the most lines it holds, or one whose
    // discount would be more than what is left; the same phrase twice in a section, or the
    // section full; an undo after its time
    'no_previous',
    'invoice_not_draft',
    'invoice_full',
    'discount_exceeds',
    'duplicate_phrase',
    'phrase_limit',
    'gone',
    // signing (A-07-07): an addendum on a draft; an empty draft that holds something now (with
    // `visitIds`)
    'visit_not_signed',
    'not_empty',
    // files (A-07-08): above the size a file may have (with `maxBytes`); a type or content that is
    // not accepted; another content than its hash; a chunk at another offset than the server's
    // (with `offset`); an upload past its time; the chart's attachments of a day (with
    // `dailyLimit`); too many uploads at once
    'file_too_large',
    'unsupported_type',
    'checksum_mismatch',
    'offset_mismatch',
    'upload_expired',
    'attachments_daily_limit',
    'upload_rate_limited',
    // attachments and expense photos (A-07-09): a file that is not there to take; a photo for
    // another drawer movement than an expense, or after its session closed
    'file_not_found',
    'not_expense',
    'session_closed',
    // drugs (A-08-02): the clinic's own list has the same name, strength and form (with `drug`);
    // Shifa's prescription templates enabled before the drug list
    'duplicate_drug',
    'needs_drug_list',
  ])
  .meta({ id: 'ErrorCode', description: 'Stable machine-readable error code.' });
export type ErrorCode = z.infer<typeof ErrorCode>;

/** Zod 4 issue codes, and the API's own field codes after them, as reported in `details[].code` of a `validation_failed` error. */
export const ValidationIssueCode = z
  .enum([
    'invalid_type',
    'too_big',
    'too_small',
    'invalid_format',
    'not_multiple_of',
    'unrecognized_keys',
    'invalid_union',
    'invalid_key',
    'invalid_element',
    'invalid_value',
    'custom',
    // A-02-06: a branch's area is not in its city (or has no city)
    'area_not_in_city',
  ])
  .meta({ id: 'ValidationIssueCode' });
export type ValidationIssueCode = z.infer<typeof ValidationIssueCode>;

/**
 * Which rule failed, where one field has several causes (A-04 screen contract, "Validation"):
 * `time_zone` a zone the runtime does not know (A-04-02); a weekly shift's `overlap_same_day`,
 * `end_before_start`, `after_midnight`, `shorter_than_step`, `capacity_range`, a week's or an
 * exception's `effective_date` and an exception's `range` (A-04-03). Later slices add their keys.
 */
export const ValidationIssueReason = z
  .enum([
    'time_zone',
    'overlap_same_day',
    'end_before_start',
    'after_midnight',
    'shorter_than_step',
    'capacity_range',
    'effective_date',
    'range',
    // booking (A-04-04)
    'past',
    'not_offered',
    'room_not_of_type',
    // the queue's search of today's patients (A-05-02)
    'too_short',
    // a queue move's `after` names no waiting patient of the same queue (A-05-03)
    'move_target',
    // a screen's `memberIds` or `roomIds` missing for its `showBy`, or given for the other (A-05-06)
    'show_by',
    'last_currency',
    'override_max_bound',
    'max_categories',
    'cash_unit',
    'percent',
    // exchange rates (A-06-03): give above receive; about ×100 or ÷100 of the previous rate (the
    // old pound); a time before now or past the branch day; the base currency (it needs no
    // rate); a currency the branch turned off; a branch scope without its branch (or a branch
    // with the clinic scope); a large change confirmed without its reason; a rate missing or
    // zero; an override beyond the clinic's maximum (A-06-06 answers it)
    'give_above_receive',
    'old_pound',
    'not_today',
    'base_currency',
    'currency_off',
    'branch_scope',
    'reason_required',
    'rate',
    'override_out_of_bound',
    // the price list (A-06-04a): a branch price in another currency than the service's; a
    // currency change without a new price; a branch the clinic does not have (or archived); an
    // appointment type the clinic does not have (or archived)
    'branch_price_currency',
    'price_required',
    'branch',
    'appointment_type',
    // an inactive service sent with appointment types (A-06-10, OD-211)
    'inactive_with_types',
    // invoices (A-06-04b): a discount that is not a number of minor units or a percentage, or
    // takes off more than the line or the invoice holds
    'discount_value',
    // cash sessions (A-06-05): an archived expense category; a count's currencies (one missing,
    // twice, or not the session's) or a count with both or neither of amount and notes; a note
    // value not among the currency's notes
    'archived_category',
    'count_currency',
    'note_value',
    // payments (A-06-06): a transfer not in SYP, or without its reference (or a reference on
    // cash); the cashier's allocation not summing to what the payment applied, or naming a line
    // not of the paid invoices (or above its due); invoices of different patients or branches; an
    // invoice or a change currency twice
    'transfer_currency',
    'transfer_reference',
    'allocation_sum',
    'allocation_line',
    'invoice_patient',
    'invoice_branch',
    'duplicate_invoice',
    'change_currency',
    'override_non_cash',
    'transfer_over_due',
    // deposits, credit, refunds, plans and commission (A-06-07): credit above what is due; a
    // deposit's target (an invoice and a patient, neither, a voided or paid invoice, or credit
    // spent in a deposit); a plan not adding up (with `difference`); a new due date before today;
    // a refund line in a currency the branch or session lacks; a refund naming none or several
    // of a receipt, an invoice and a patient (or a receipt of several invoices); a percentage
    // outside 0–100 (the rule's or the lab's, or a lab percentage without `lab: percent`); a
    // rule before the current month (or before joining); a member who is not a doctor; a second
    // rule on the same date
    'credit_over_due',
    'deposit_target',
    'plan_sum_mismatch',
    'past_due_date',
    'refund_currency',
    'refund_target',
    'pct_range',
    'lab_pct_range',
    'before_month_start',
    'not_a_doctor',
    'rule_date_taken',
    // visits (A-07-02): an appointment whose patient is not in the room; a visit without an
    // appointment lacking its type; a section not of the note's template, or longer than it takes
    'appointment_not_in_room',
    'visit_type_required',
    'unknown_link_id',
    'section_too_long',
    // vitals (A-07-03): not a decimal of the vital's places; a systolic pressure not above the
    // diastolic; a time ahead of now or before the visit's day; both or neither of a visit and an
    // appointment; an appointment whose patient has not arrived today
    'scale',
    'systolic_not_above',
    'taken_at',
    'visit_or_appointment',
    'appointment_not_arrived',
    // clinical settings (A-07-03): a low bound above the high; a bound outside the plausible
    // limits; a range the age band has none of (BMI under 18); hours outside 4–72
    'low_above_high',
    'outside_limits',
    'band_not_classified',
    'hours_range',
    // diagnoses (A-07-04): a side on one that has none; a code or version clinics were never given;
    // a date after today, or before the problem began
    'not_lateral',
    'unknown_diagnosis',
    'future_date',
    'before_since',
    // the platform's clinical lists (A-07-04): a reason under ten characters
    'reason_too_short',
    // the chart's history (A-07-05): a field its type needs or does not have; a pregnancy's
    // expected date before today; a year after this one; an ending without its reason; a chart
    // with the most items it can hold
    'history_field',
    'expected_date_past',
    'future_year',
    'missing_reason',
    'history_full',
    // copying, phrases and the follow-up (A-07-06): a text that is not the named visit's; an
    // order that is not exactly the section's phrases; a follow-up for another patient's visit
    'not_copied',
    'ids_mismatch',
    'follow_up_patient',
    // signing (A-07-07): a visit with no chief complaint and no diagnosis; an addendum's own
    // reason missing, or given with one of the list's
    'empty_visit',
    'missing_other_reason',
    // files (A-07-08): a chunk of another length than `chunkSize`, or than what is left
    'chunk_size',
    // attachments (A-07-09): a paper dated after today; hidden ones asked for by a member who may
    // not see them; hiding for another reason without words
    'paper_date_future',
    'include_hidden_not_allowed',
    'missing_note',
    // drugs (A-08-02): a review of a list of medicines or reports without the reviewer's
    // profession; a drug group the platform does not have
    'reviewer_role_required',
    'unknown_group',
  ])
  .meta({ id: 'ValidationIssueReason' });
export type ValidationIssueReason = z.infer<typeof ValidationIssueReason>;

/** One invalid field: where it is and what is wrong. Never carries the submitted value. */
export const ValidationIssue = z
  .object({
    /** `params.id`, `query.limit`, `body.items.0.name`; `body` for the body as a whole. */
    path: z.string(),
    code: ValidationIssueCode,
    /** The rule's key when the field's schema names one (A-04-02: `time_zone`). */
    reason: ValidationIssueReason.optional(),
  })
  .meta({ id: 'ValidationIssue' });
export type ValidationIssue = z.infer<typeof ValidationIssue>;

export {
  AccessReason,
  ExistingDrug,
  LimitReached,
  PlaceKind,
  SessionEndReason,
  ShiftOverlap,
  StaleChange,
  SupportEnded,
  SupportEndedBy,
} from './error-shapes.ts';

export const ErrorBody = z
  .object({
    code: ErrorCode,
    /** Fixed English text per code, for logs and developers; never shown to users. */
    message: z.string(),
    /** Present only when `code` is `validation_failed`. */
    details: z.array(ValidationIssue).optional(),
    /** End of a lock (ISO 8601, UTC): only with `phone_locked`, `ip_blocked`, `mfa_locked`. */
    until: z.iso.datetime().optional(),
    /** Why the session ended: only with `session_expired` (A-01a criterion 9). */
    reason: SessionEndReason.optional(),
    /** The limit that refused the add: only with `limit_reached` (A-02 criterion 4). */
    limitReached: LimitReached.optional(),
    /** How the support grant ended: only with `session_expired`, reason `support_ended`. */
    supportEnded: SupportEnded.optional(),
    /** Which place of a branch was archived: only with `place_archived` on a branch save. */
    place: PlaceKind.optional(),
    /** Who saved since the form was filled, and when: only with `stale` (A-03-02). */
    stale: StaleChange.optional(),
    /** The charts not acknowledged: only with `possible_duplicate` (A-03-04). */
    candidates: z.array(DuplicateCandidate).optional(),
    /** The field keys (`cf_…`) the member may not edit: only with `field_not_editable` (A-03-06). */
    fieldKeys: z.array(z.string()).optional(),
    /**
     * The name that holds a folded duplicate, as the clinic typed it: only with `name_taken`
     * (A-04-02; a room in its branch, an appointment type in the clinic).
     */
    existingName: z.string().optional(),
    /** The other branch's shift: only with `shift_overlap` (A-04-03). */
    shiftOverlap: ShiftOverlap.optional(),
    /**
     * The appointment's status now: only with `invalid_transition` (A-05-02), so the screen
     * redraws the row; it refetches the card for the rest (no names in an error).
     */
    status: AppointmentStatus.optional(),
    /**
     * The occurrence's card now: only with `stale` on a queue write that carried `expectVersion`
     * (A-05-03), so the screen draws the fresh order at once.
     */
    card: QueueCard.optional(),
    /** The call another device made first: only with `already_called` (A-05-04, G5). */
    call: QueueCall.optional(),
    /** Wrong codes the screen may still take: only with `code_invalid` (A-05-06, G19). */
    attemptsLeft: z.int().min(0).optional(),
    /** The clinic's first financial posting: only with `base_locked` (A-06-02). */
    firstPostingAt: z.iso.datetime().optional(),
    /** The previous rate's receive side: only with `validation_failed` `old_pound` (A-06-03). */
    previous: z.string().optional(),
    /** The change from the previous rate, signed: only with `large_change` (A-06-03). */
    changePct: z.string().optional(),
    /** The clinic's confirmation limit: only with `large_change` (A-06-03). */
    confirmPct: z.string().optional(),
    /** The clinic's override maximum: only with `override_out_of_bound` (A-06-03, A-06-06). */
    maxPct: z.string().optional(),
    /** The service holding the name or code: only with `name_taken`, `code_taken` (A-06-04a). */
    serviceId: z.uuid().optional(),
    /** That service's code, or null: only with `name_taken`, `code_taken` (A-06-04a). */
    serviceCode: z.string().nullable().optional(),
    /** The clinic's discount limit: only with `discount_above_limit` (A-06-04b). */
    limitPct: z.string().optional(),
    /** Why the currency is fixed: only with `currency_locked` (A-06-04b). */
    lockReason: CurrencyLockReason.optional(),
    /** What was paid on the invoice: only with `has_payments` (A-06-04b, gap 25). */
    paid: Money.optional(),
    /** The invoice now: only with `stale` on an invoice write (A-06-04b, improvement 7). */
    invoice: Invoice.optional(),
    /** The member's session past its day: only with `previous_not_closed` (A-06-05, gap 41). */
    sessionId: z.uuid().optional(),
    /** The open sessions holding the currency: only with `currency_in_open_session` (gap 55). */
    sessionIds: z.array(z.uuid()).optional(),
    /** The invoice that cannot be paid: only with `invoice_not_payable` (A-06-06). */
    invoiceId: z.uuid().optional(),
    /** Its state: only with `invoice_not_payable` (A-06-06). */
    state: InvoiceState.optional(),
    /** The rates in force now: only with `rates_changed` (A-06-06, gap 19). */
    rates: RatesNow.optional(),
    /** The currency with no rate today: only with `no_rate_today` on a payment (A-06-06). */
    currency: BillingCurrency.optional(),
    /** What may still be given back: only with `refund_exceeds_paid` (A-06-07, gap 22). */
    cap: RefundCap.optional(),
    /** The plan's sum less what it must add up to: only with `plan_sum_mismatch` (A-06-07). */
    difference: Money.optional(),
    /** The stale sections as the server holds them: only with `stale_visit` (A-07-02). */
    conflicts: z.array(VisitConflict).optional(),
    /** The other sections of the same save, now saved: only with `stale_visit` (A-07-02). */
    savedSections: z.array(VisitSection).optional(),
    /** The values refused and their limits: only with `vital_implausible` (A-07-03). */
    fields: z.array(VitalOutsideLimits).optional(),
    /** The drafts that are not empty: only with `not_empty` (A-07-07). */
    visitIds: z.array(z.uuid()).optional(),
    /** The largest file: only with `file_too_large` (A-07-08). */
    maxBytes: z.int().min(1).optional(),
    /** Where the upload goes on from: only with `offset_mismatch` (A-07-08). */
    offset: z.int().min(0).optional(),
    /** Attachments a chart takes in a day: only with `attachments_daily_limit` (A-07-08). */
    dailyLimit: z.int().min(1).optional(),
    /** Why reading is refused: only with `forbidden` on a clinical read (A-07-05, gap 18). */
    accessReason: AccessReason.optional(),
    /** The clinic drug repeated: only with `duplicate_drug` (A-08-02, gap 15). */
    drug: ExistingDrug.optional(),
  })
  .meta({ id: 'ErrorBody' });
export type ErrorBody = z.infer<typeof ErrorBody>;

/** The response body of every error. */
export const ErrorEnvelope = z.object({ error: ErrorBody }).meta({ id: 'ErrorEnvelope' });
export type ErrorEnvelope = z.infer<typeof ErrorEnvelope>;

export { CODE_MESSAGES } from './error-messages.ts';
export { envelopeFor, STATUS_ERRORS } from './status-errors.ts';

/** Message of a `validation_failed` error (same text as a plain 400). */
export const VALIDATION_FAILED_MESSAGE = 'Bad request';
