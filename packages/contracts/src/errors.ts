// The one error envelope and the central error-code catalogue (ADR-0013), shared by the API,
// the web apps and the patient app. Codes are stable: clients translate them, never `message`.
import { z } from 'zod';
import { AppointmentStatus } from './appointment-status.ts';
import { CurrencyLockReason, Invoice, InvoiceState } from './billing-invoices.ts';
import { RatesNow } from './billing-rate-shapes.ts';
import { RefundCap } from './billing-receipts.ts';
import {
  DocumentNumber,
  Prescription,
  PrescriptionDraft,
  UnacknowledgedLine,
} from './clinical-prescription-shapes.ts';
import { ReportDraft } from './clinical-report-shapes.ts';
import { VisitConflict, VisitSection } from './clinical-shapes.ts';
import { VitalOutsideLimits } from './clinical-vital-shapes.ts';
import { CONSENT_ERRORS } from './dental-consent-errors.ts';
import { PlanCopy } from './dental-plan-copy.ts';
import { DENTAL_PLAN_ERRORS } from './dental-plan-errors.ts';
import {
  AccessReason,
  AlreadyDecided,
  AnswerHandled,
  BookingLimit,
  ConsentOffer,
  CurrencyPlan,
  ExistingDrug,
  HeldRecord,
  LimitReached,
  PlaceKind,
  PublicPageCheck,
  ReplyHandled,
  RequestHandled,
  ReviewEnded,
  SessionEndReason,
  ShiftOverlap,
  StaleChange,
  SupportEnded,
  TaskTaken,
} from './error-shapes.ts';
import { BillingCurrency, Money } from './money-shapes.ts';
import { PATIENT_APP_ERRORS } from './patient-app-errors.ts';
import { DuplicateCandidate } from './patient-card.ts';
import { PrintSettings } from './print-settings-shapes.ts';
import { NextFree } from './public-shapes.ts';
import { QueueCall, QueueCard } from './queue-card.ts';
import { PayoutPreview, Statement, StatementMonth } from './statement-shapes.ts';
import { TEAM_ERRORS } from './team-errors.ts';
import { ValidationIssue } from './validation-issue.ts';
import { VoiceSettings } from './voice-sound.ts';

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
    // team, branches, clinic switcher and account (A-01-04 to A-01-12)
    ...TEAM_ERRORS,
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
    // «لم يحضر» of a patient whose visit is signed or holds the doctor's work (audit SCH-04)
    'visit_written',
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
    // patients' messages (A-09-03): moved and cancelled are never switched off
    'event_locked',
    // reception's list and patients' replies (A-09-04): another member holds the task; its time
    // passed or someone dealt with it; the reply was dealt with; the message waits, or left,
    // already; what it would say is not so
    'taken',
    'task_closed',
    'reply_handled',
    'already_waiting',
    'already_sent',
    'not_true_now',
    // the clinic's WhatsApp (A-09-02): the risk text changed since it was read; a number is linked;
    // none is; the super admin stopped sending; the gateway does not answer; the QR was not scanned
    // in time; the 24 hours after a warning are not over
    'risk_changed',
    'already_linked',
    'not_linked',
    'stopped_by_platform',
    'gateway_down',
    'scan_expired',
    'still_paused',
    // proving a phone (A-09-02): the platform's number is not linked; a proof past its use; a claim
    // code nobody holds or already confirmed (`code_expired` past its time); an invitation answered
    // by an unverified phone, or past its time
    'verification_down',
    'proof_expired',
    'code_unknown',
    'claim_used',
    'phone_unverified',
    'invitation_expired',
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
    // printing (A-08-02): a logo, signature or stamp that does not decode
    'file_unreadable',
    // prescriptions and issued documents (A-08-03): a draft that was issued (with `documentId`);
    // lines that meet a recorded allergy without a reason (with `lineIds`, `lineAllergies`);
    // signing a visit that still has a draft (with `drafts`); cancelling twice
    'document_issued',
    'allergy_unacknowledged',
    'draft_prescription',
    'already_cancelled',
    // printing documents (A-08-04): the stored PDF is still being made; no paper to take back
    'copy_pending',
    'not_cancelled',
    // plan bundles (A-08-05): changed since the doctor read it; undoing one of whose parts was
    // changed since
    'bundle_changed',
    'changed_since',
    // what the patient sees (A-11b-03): the summary of a visit still open; a file hidden in the
    // chart
    'not_signed',
    'file_hidden',
    // the mouth on paper and in the app (B-01-06): merged charts still disagree on a tooth
    'teeth_unsettled',
    // the public page (A-11a-02): something it needs is missing (with `pageChecks`); an address
    // another clinic has or had; the page's address is chosen once; the page is not published
    'not_ready',
    'address_taken',
    'address_fixed',
    'not_published',
    // public times (A-11a-02): the doctor takes no online booking in the branch
    'online_off',
    // a doctor's verification (A-11a-02): stopped by the platform; a request waits for its
    // decision; another super admin decided first (with `decided`)
    'stopped',
    'in_review',
    'already_decided',
    // voice packs (A-10-02): an archive that is none; its version already here; «صحيح» without
    // hearing the clip to its end; publishing before the review is whole (`not_ready` above, with
    // `missing`); a return to a version never published; no version published yet
    'not_a_pack',
    'version_taken',
    'not_played',
    'not_restorable',
    'no_pack',
    // reports (A-12-02): a call about an installment that is paid (or of a voided invoice); a
    // report past the database's time limit
    'installment_paid',
    'report_timeout',
    // report files (A-12-03): more rows than the format takes (with `limit`, `rows`); no PDF
    // service; no file storage, or it does not answer
    'too_many_rows',
    'pdf_unavailable',
    'storage_unavailable',
    // statements (A-12-03): approving a total that changed, twice, before the month ended, before
    // an earlier month (with `month`), or without a rule unasked
    'total_changed',
    'month_open',
    'earlier_month_open',
    'no_rule',
    'already_approved',
    // payouts (A-12-03): of a month not approved; the drawer holds less (with `holds`); above what
    // is left; the rate changed (with `payoutPreview`); one's own; reversed already
    'not_approved',
    'drawer_short',
    'above_remaining',
    'rate_changed',
    'own_statement',
    'already_reversed',
    // a branch's voice (A-10-03): it is switched off; it is muted now
    'voice_off',
    'muted',
    // the clinic's full export (A-12-04): without a second factor passed in this session; one waits
    // or runs already; today's is done (with `nextAllowedAt`); only a stopped one begins again, and
    // only for the owner who started it; deleted
    'mfa_required',
    'export_running',
    'export_today',
    'export_not_ready',
    'not_stopped',
    'not_starter',
    'deleted',
    // booking online (A-11a-04). A hold: no number left (with `nearest`), too many holds nobody
    // stands behind, over. The account: a new privacy text, a wrong birth year (with
    // `attemptsLeft`). A change: past the deadline, three moves made, one waits, over a booking of
    // one's own, a number. The clinic asks for a call (with `clinicPhone`). A request: handled
    // (with `requestHandled`), past its time, its first appointment closed; a chart with a visit
    'queue_full',
    'busy',
    'hold_ended',
    'privacy_changed',
    'year_wrong',
    'too_late',
    'moves_used',
    'move_waiting',
    'overlaps_own',
    'not_movable',
    'call_clinic',
    'request_handled',
    'request_expired',
    'original_closed',
    'has_visit',
    // dental plans (B-02-02)
    ...DENTAL_PLAN_ERRORS,
    // consents (B-02-09)
    ...CONSENT_ERRORS,
    // the patient app (A-11b-04)
    ...PATIENT_APP_ERRORS,
  ])
  .meta({ id: 'ErrorCode', description: 'Stable machine-readable error code.' });
export type ErrorCode = z.infer<typeof ErrorCode>;

export * from './error-shapes.ts';
export {
  ValidationIssue,
  ValidationIssueCode,
  ValidationIssueReason,
} from './validation-issue.ts';

export const ErrorBody = z
  .object({
    code: ErrorCode,
    /** Fixed English text per code, for logs and developers; never shown to users. */
    message: z.string(),
    /** Present only when `code` is `validation_failed`. */
    details: z.array(ValidationIssue).optional(),
    /**
     * End of a lock (ISO 8601, UTC): only with `phone_locked`, `ip_blocked`, `mfa_locked`, and with
     * `rate_limited` on proving a phone (A-09-02).
     */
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
    /** When self check-in opens: only with `too_early` (A-11b-04). */
    opensAt: z.iso.datetime().optional(),
    /** Tries left: with `code_invalid` (A-05-06, G19), `year_wrong` (A-11a-04), `no_match`. */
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
    /** The clinic's discount limit: only with `discount_above_limit` (A-06-04b), `discount_limit` (B-02-02). */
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
    /** The invoice that cannot be paid: only with `invoice_not_payable` (A-06-06); the other draft: `draft_exists`. */
    invoiceId: z.uuid().optional(),
    /** Its state: only with `invoice_not_payable` (A-06-06). */
    state: InvoiceState.optional(),
    /** The rates in force now: only with `rates_changed` (A-06-06, gap 19). */
    rates: RatesNow.optional(),
    /** The currency with no rate today: only with `no_rate_today` on a payment (A-06-06). */
    currency: BillingCurrency.optional(),
    /** What may still be given back: only with `refund_exceeds_paid` (A-06-07, gap 22). */
    cap: RefundCap.optional(),
    /** The plan's sum less what it must add up to: with `plan_sum_mismatch` (A-06-07), `does_not_add_up`. */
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
    /** The page as it is now, and the fields changed since: with `stale` on its save (A-08-02). */
    printSettings: PrintSettings.optional(),
    changedFields: z.array(z.string()).optional(),
    /** The draft as the server holds it: only with `stale` on a prescription (A-08-03). */
    prescription: Prescription.optional(),
    /** What the draft was issued as: only with `document_issued` (A-08-03, A-08-05). */
    documentId: z.uuid().optional(),
    /** With `allergy_unacknowledged`, and with 400 `incomplete_line` (A-08-03). */
    lineIds: z.array(z.uuid()).optional(),
    /** What each of them meets: only with `allergy_unacknowledged` (A-08-03). */
    lineAllergies: z.array(UnacknowledgedLine).optional(),
    /** The visit's drafts: only with `draft_prescription` (A-08-03). */
    drafts: z.array(PrescriptionDraft).optional(),
    /** The report as the server holds it: only with `stale` on a report (A-08-05). */
    reportDraft: ReportDraft.optional(),
    /** What the page needs: only with `not_ready` (A-11a-02). */
    pageChecks: z.array(PublicPageCheck).optional(),
    /** Who decided first: only with `already_decided` (A-11a-02). */
    decided: AlreadyDecided.optional(),
    /** Clips still to be approved: only with `not_ready` on a voice pack (A-10-02). */
    missing: z.int().min(0).optional(),
    /** The most rows the format takes, and how many there are: only with `too_many_rows` (A-12-03). */
    limit: z.int().min(0).optional(),
    rows: z.int().min(0).optional(),
    /** The month to approve first: only with `earlier_month_open` (A-12-03). */
    month: StatementMonth.optional(),
    /** As it is now: with `total_changed`, `already_approved`, and `stale` on a payout (A-12-03). */
    statement: Statement.optional(),
    /** What the drawer holds: only with `drawer_short` (A-12-03). */
    holds: Money.optional(),
    /** The payment at the rate in force now: only with `rate_changed` (A-12-03). */
    payoutPreview: PayoutPreview.optional(),
    /** The branch's voice as it is now: only with `stale` on its save (A-10-03). */
    voice: VoiceSettings.optional(),
    /** Who holds the task: only with `taken` (A-09-04). */
    taken: TaskTaken.optional(),
    /** Who dealt with the patient's reply: only with `reply_handled` (A-09-04). */
    replyHandled: ReplyHandled.optional(),
    /** When another export may start: only with `export_today` (A-12-04). */
    nextAllowedAt: z.iso.datetime().optional(),
    /** The nearest free times: with `slot_taken` and `queue_full` online (A-11a-04). */
    nearest: z.array(NextFree).optional(),
    /** Which limit of online booking: only with `limit_reached` there (A-11a-04). */
    bookingLimit: BookingLimit.optional(),
    /** Whom to call: with `call_clinic` (A-11a-04) and `reception_needed` (A-11b-04). */
    clinicPhone: z.string().nullable().optional(),
    /** The records and the plans that hold them: only with `record_held` (B-02-02). */
    held: z.array(HeldRecord).optional(),
    /** Only with `record_changed` (B-02-02). */
    recordIds: z.array(z.uuid()).optional(),
    /** With `record_ended`, `service_off`, `item_done` (B-02-02), `item_not_accepted`, `item_booked`, `item_charged`. */
    itemIds: z.array(z.uuid()).optional(),
    /** The plan as the patient has it now: with a refused answer from the app (B-02-04). */
    planCopy: PlanCopy.optional(),
    /** Who followed it up: only with `already_handled` (B-02-04). */
    answerHandled: AnswerHandled.optional(),
    /** How it was ended, and by whom: only with `ended` (B-02-07). */
    reviewEnded: ReviewEnded.optional(),
    /** The plans whose accepted treatments hold the currency: only with `currency_in_use` (B-02-02). */
    plans: z.array(CurrencyPlan).optional(),
    /** The services saved since: only with `stale` on many prices (B-02-02). */
    serviceIds: z.array(z.uuid()).optional(),
    /** The pick refused: only with `name_taken` on ready treatments (B-02-02). */
    readyKey: z.string().optional(),
    /** The number it was signed under: only with `already_signed` (B-02-09). */
    consentNumber: DocumentNumber.optional(),
    /** What there is instead: only with `no_text` (B-02-09). */
    consentOffers: z.array(ConsentOffer).optional(),
    /** Who answered the request first: only with `request_handled` (A-11a-04). */
    requestHandled: RequestHandled.optional(),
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
