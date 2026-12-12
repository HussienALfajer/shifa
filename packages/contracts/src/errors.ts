// The one error envelope and the central error-code catalogue (ADR-0013), shared by the API,
// the web apps and the patient app. Codes are stable: clients translate them, never `message`.
import { z } from 'zod';
import { AppointmentStatus } from './appointment-status.ts';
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

/** Which place of a branch save was archived (with 409 `place_archived`; A-02-06). */
export const PlaceKind = z.enum(['city', 'area']).meta({ id: 'PlaceKind' });
export type PlaceKind = z.infer<typeof PlaceKind>;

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
  })
  .meta({ id: 'ErrorBody' });
export type ErrorBody = z.infer<typeof ErrorBody>;

/** The response body of every error. */
export const ErrorEnvelope = z.object({ error: ErrorBody }).meta({ id: 'ErrorEnvelope' });
export type ErrorEnvelope = z.infer<typeof ErrorEnvelope>;

/** Code and fixed message per HTTP status. Unlisted 4xx → 400's entry, unlisted 5xx → 500's. */
export const STATUS_ERRORS: Readonly<Record<number, { code: ErrorCode; message: string }>> = {
  400: { code: 'bad_request', message: 'Bad request' },
  401: { code: 'unauthorized', message: 'Unauthorized' },
  403: { code: 'forbidden', message: 'Forbidden' },
  404: { code: 'not_found', message: 'Not found' },
  405: { code: 'method_not_allowed', message: 'Method not allowed' },
  406: { code: 'not_acceptable', message: 'Not acceptable' },
  408: { code: 'request_timeout', message: 'Request timeout' },
  409: { code: 'conflict', message: 'Conflict' },
  413: { code: 'payload_too_large', message: 'Payload too large' },
  414: { code: 'uri_too_long', message: 'URI too long' },
  415: { code: 'unsupported_media_type', message: 'Unsupported media type' },
  422: { code: 'unprocessable_entity', message: 'Unprocessable entity' },
  429: { code: 'too_many_requests', message: 'Too many requests' },
  500: { code: 'internal_error', message: 'Internal server error' },
  503: { code: 'service_unavailable', message: 'Service unavailable' },
};

/** Fixed messages of the codes that are not a plain status (clients translate the code). */
export const CODE_MESSAGES: Readonly<Partial<Record<ErrorCode, string>>> = {
  invalid_credentials: 'Invalid phone or password',
  phone_locked: 'Too many failed sign-ins for this phone',
  ip_blocked: 'Too many failed sign-ins from this address',
  session_expired: 'Session expired',
  link_invalid: 'This link is no longer valid',
  password_too_short: 'Password too short',
  password_common: 'Password too common',
  password_contains_phone: 'Password contains the phone number',
  mfa_enrolment_required: 'Two-factor enrolment required',
  mfa_challenge_required: 'Two-factor code required',
  mfa_locked: 'Too many wrong codes',
  invalid_code: 'Invalid code',
  clock_skew: 'Code from a device whose clock is off',
  owner_setup_pending: 'The clinic’s owner has not set up their account yet',
  last_owner: 'The clinic must keep at least one active owner',
  phone_in_team: 'This phone is already a member of this clinic',
  account_shared: 'This account works in another clinic; recovery goes through the platform',
  permission_not_sensitive: 'Only sensitive permissions can be switched per member',
  last_branch: 'The clinic must keep at least one active branch',
  branch_archived: 'This branch is archived',
  clinic_suspended: 'This clinic account is suspended',
  no_clinic: 'No clinic is available for this account',
  branch_not_held: 'No role in this branch',
  password_unchanged: 'The new password is the current one',
  branch_required: 'Choose a branch',
  owner_mfa_platform: 'An owner’s two-factor is reset through the platform',
  mfa_already_enrolled: 'Two-factor is already enrolled',
  mfa_not_started: 'Two-factor enrolment was not started',
  mfa_not_owed: 'No two-factor code is due for this session',
  mfa_not_enrolled: 'Two-factor is not enrolled',
  owner_role_protected: 'Only the owner themselves or the platform removes an owner’s role',
  owner_account_exists: 'The clinic’s owner already has an account',
  member_deactivated: 'This member is deactivated',
  member_not_deactivated: 'This member is not deactivated',
  member_account_exists: 'This member has already accepted; their phone cannot change',
  self_action: 'Not allowed on your own membership',
  invitation_other_phone: 'This invitation was sent to another phone number',
  branch_not_archived: 'This branch is not archived',
  limit_reached: 'The clinic has reached a limit of its plan',
  feature_unavailable: 'This feature is not available to this clinic',
  setting_locked: 'This setting is locked by the platform',
  setting_not_lockable: 'This setting cannot be locked for a clinic',
  support_active: 'You already have open support access to this clinic',
  support_ended: 'This support access has ended',
  support_read_only: 'Support access is read-only',
  place_name_taken: 'A place with this name already exists here',
  place_archived: 'This place is archived',
  place_not_archived: 'This place is not archived',
  announcement_link: 'An announcement is plain text, without a link',
  announcement_ended: 'This announcement has ended',
  previous_file_number_taken: 'Another chart of this clinic has this previous file number',
  patient_id_taken: 'This chart id holds another chart',
  patient_archived: 'This chart is archived',
  patient_not_archived: 'This chart is not archived',
  patient_merged: 'This chart was merged into another',
  stale: 'Someone else saved this record since you opened it',
  rate_limited: 'Too many searches in a short time',
  possible_duplicate: 'Charts like this one exist; acknowledge them to register anyway',
  doctor_not_member: 'A treating doctor must be a doctor member of this clinic',
  field_not_editable: 'Your roles may not edit one of these clinic fields',
  patient_not_active: 'An archived or merged chart cannot be merged',
  name_taken: 'Another active record here has this name',
  types_exist: 'The clinic already has appointment types',
  already_archived: 'This record is already archived',
  not_archived: 'This record is not archived',
  order_changed: 'The list changed since it was ordered',
  shift_overlap: 'The doctor works in another branch at this time',
  exception_overlap: 'The doctor already has a leave or extra shift at this time',
  exception_past: 'An ended exception cannot change',
  slot_taken: 'This time was just booked',
  outside_hours: 'The doctor does not work at this time',
  shift_full: 'This shift has no number left',
  overbook_limit: 'The doctor’s extra bookings for this shift are used up',
  appointment_id_taken: 'This appointment id holds another booking',
  appointment_cancelled: 'This appointment is cancelled',
  appointment_past: 'This appointment’s time has passed; it can only be cancelled',
  invalid_transition: 'This appointment cannot make this move from its status',
  not_today: 'This appointment is not today',
  outside_arrival_window: 'The arrival window of this shift has closed',
  device_mismatch: 'This device is not the one bound to the session',
  device_required: 'Register this device before making reception changes',
  label_taken: 'Another device of the clinic has this name',
  command_id_taken: 'This command id holds another change',
  no_shift_now: 'The doctor has no shift in progress now',
  already_called: 'Another device called the next patient first',
  nobody_waiting: 'Nobody is waiting or in the room',
  nobody_in_room: 'Nobody is in the room',
  occurrence_not_live: 'This shift has closed for calls',
  undo_expired: 'This call can no longer be undone',
  recall_too_soon: 'The last call was a moment ago',
  realtime_unavailable: 'Live updates are not available; the screen refreshes on its own',
  code_invalid: 'This pairing code is not valid',
  code_expired: 'This pairing code has expired',
  code_locked: 'Too many wrong pairing codes; try again later',
  screen_revoked: 'This screen was removed from the clinic',
  screen_offline: 'This screen is not connected now',
  not_waiting: 'This patient is no longer waiting',
  expired: 'This link has expired',
  not_synced: 'This ticket has not reached the clinic yet',
  cursor_too_old: 'These changes are no longer kept; take a fresh snapshot',
  batch_too_large: 'Too many commands in one request; send them in chunks',
  base_locked: 'The base currency is locked since the clinic’s first financial posting',
  large_change: 'The rate changed more than the confirmation limit; confirm it with a reason',
  no_branch_override: 'This branch has no rate of its own to end',
  code_taken: 'Another service of the clinic has this code',
};

/** Message of a `validation_failed` error (same text as a plain 400). */
export const VALIDATION_FAILED_MESSAGE = 'Bad request';

/** The envelope for `status`, falling back to 400's or 500's entry. */
export function envelopeFor(status: number): ErrorEnvelope {
  const fallback = status < 500 ? 400 : 500;
  const entry = STATUS_ERRORS[status] ?? STATUS_ERRORS[fallback] ?? STATUS_ERRORS[500];
  return {
    error: { code: entry?.code ?? 'internal_error', message: entry?.message ?? 'Internal error' },
  };
}
