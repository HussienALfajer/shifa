// What a `validation_failed` answer says of each refused field (ADR-0013), part of the envelope in
// errors.ts: a stable code, and for a rule of our own its reason. Never the value.
import { z } from 'zod';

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
    // rule before joining or inside a month already approved; a member who is not a doctor; a second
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
    // B-02-04: a planned treatment of another patient
    'plan_patient',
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
    // the teeth of a photo (B-01-06): a number that is no tooth; sent by a member who does not read
    // the notes
    'unknown_tooth',
    'teeth_not_allowed',
    // drugs (A-08-02): a review of a list of medicines or reports without the reviewer's
    // profession; a drug group the platform does not have
    'reviewer_role_required',
    'unknown_group',
    // printing (A-08-02): the empty bands of preprinted paper, a branch that is not an active one
    // of the clinic, signing by picture without a signature
    'top_range',
    'bottom_range',
    'unknown_branch',
    'no_signature_image',
    // prescriptions (A-08-03): more than 15 lines; an advice over its length; a number typed for
    // what is not counted; a drug clinics were never given; an acknowledgement without its reason,
    // or of a line that meets no allergy; before issuing, no line at all, a line without dose,
    // frequency or duration, or a medication line that is not there; a replacement of a paper
    // written for the wrong patient
    'too_many_lines',
    'advice_too_long',
    'not_countable',
    'unknown_drug',
    'reason_required',
    'nothing_to_acknowledge',
    'empty_prescription',
    'incomplete_line',
    'unknown_line',
    'replace_not_allowed',
    // reports (A-08-05): a leave of no whole number of days from 1 to 365; a day out of reach; a
    // field a report is not issued without
    'days_range',
    'day_range',
    'missing_required',
    // plan bundles (A-08-05): one with nothing in it
    'empty_bundle',
    // a text of a public page (A-11a-02): a link, a phone number, or too long; a public address
    // that is not one, or a word the platform keeps; online rules without a type; a verification
    // without a paper it needs, or that changes nothing; a licence that already ended
    'link',
    'number',
    'too_long',
    'shape',
    'reserved',
    'no_type',
    'paper_missing',
    'nothing_changed',
    'ended',
    // a branch's voice (A-10-03): two of its periods overlap, one lasts no time, more than four;
    // a phrase, a room or a screen that is not one of the ready list or the branch's
    'periods_overlap',
    'period_empty',
    'too_many_periods',
    'unknown_phrase',
    'unknown_room',
    'unknown_screen',
    // reports (A-12-02): a period over 366 days, or ending before it starts; a rows key the report
    // does not have; a grouping it does not have; a promise to pay on a day gone by
    'period_too_long',
    'period_reversed',
    'unknown_rows',
    'unknown_group_by',
    'promise_in_past',
    // the password of a full export's archive (A-12-04): under 12 characters; a sign that is not of
    // the keyboard's Latin letters, numbers and marks, which 7-Zip on Windows reads as another; one
    // that is easy to guess
    'archive_password_short',
    'archive_password_letters',
    'archive_password_easy',
    // wordings of patients' messages (A-09-03): a required placeholder left out; a link; over 500
    // characters; braces around a word that is no placeholder of the event
    'placeholder_missing',
    'link_not_allowed',
    'too_long',
    'unknown_placeholder',
    // dental plans (B-02-02). A treatment: counted by a tooth without being on the chart; without a
    // price, or switched off; without the planned record it needs; accepted already. Choices for one
    // place: not two or three with one recommended; one of them taken already; two accepted at once.
    // An offer that asks nothing. A patient under 18 without a guardian; a signature too short
    'per_without_chart',
    'no_price',
    'record_needed',
    'item_settled',
    'choice_size',
    'choice_taken',
    'one_of_choice',
    'empty_plan',
    'guardian_needed',
    'signature_short',
    // consents (B-02-09): treatments that need texts of several kinds, or of another; no signature, or
    // too small a one; a photo that is not of this chart, or was hidden, or is the paper of another consent; a part of a text left empty;
    // a cancelling without its reason
    'one_kind',
    'empty_signature',
    'photo_missing',
    'photo_used',
    'missing_part',
    'reason_needed',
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
