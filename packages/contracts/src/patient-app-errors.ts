// The error codes of the patient app (A-11b-04), a part of `ErrorCode` (errors.ts).

export const PATIENT_APP_ERRORS = [
  // Its session: ended from another phone or with the account; an app older than the oldest (426);
  // an account being deleted, which only restoring answers, or erased. Getting an account back: this
  // one is in use; three identities did not agree today. A new number: another account has it.
  // Deletion: the number is not proven for it. A phone that a clinic's reception confirmed, where the
  // phone's own proof is needed (ADR-0069)
  'session_ended',
  'app_too_old',
  'being_deleted',
  'account_erased',
  'account_in_use',
  'claim_stopped',
  'phone_in_use',
  'proof_needed',
  'phone_unproven',
  // its family and charts: ten already; the holder; what was typed does not agree (with
  // `attemptsLeft`); three tries were wrong (with `clinicPhone`); no open chart of one's own to
  // agree for; the clinic's card: the tries were cleared, the patient is under 18, the patient's own
  // account has another number than the chart (ADR-0069)
  'family_full',
  'is_holder',
  'no_match',
  'reception_needed',
  'no_own_chart',
  'attempt_gone',
  'is_minor',
  'other_phone',
  // its day: over or waiting for the clinic; self check-in before its time (with `opensAt`),
  // without an appointment there today, before the clinic's answer, switched off, or taken back by
  // reception; an arrival the patient did not record; push does not reach the phone; a paper the
  // clinic took back
  'not_active',
  'too_early',
  'nothing_today',
  'approval_waiting',
  'check_in_off',
  'reception_only',
  'not_self_recorded',
  'push_off',
  'withdrawn',
] as const;
