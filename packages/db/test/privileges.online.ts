// Privileges on the tables of the patient's account and of booking online (A-11a-04, ADR-0063), for
// privileges.test.ts and privileges-columns.test.ts.
import type { Priv } from './privileges.expected.ts';

/** What shifa_app holds: the clinic's rows and the holds of its clinic; no table of an account. */
export const ONLINE_APP: Readonly<Record<string, readonly Priv[]>> = {
  online_booking: ['SELECT', 'INSERT'],
  chart_link: ['SELECT', 'INSERT'],
  online_chart: ['SELECT', 'INSERT'],
  booking_hold: ['SELECT', 'INSERT', 'DELETE'],
  // A-11b-04: the patient app's clinic side, and the clinic's own doctors in the search
  chart_link_attempt: ['SELECT', 'INSERT', 'DELETE'],
  health_sharing: ['SELECT', 'INSERT'],
  turn_alert: ['SELECT', 'INSERT', 'DELETE'],
  release_opening: ['SELECT', 'INSERT'],
  app_news: ['SELECT', 'INSERT', 'DELETE'],
  published_doctor: ['SELECT', 'INSERT', 'DELETE'],
};

/** What shifa_auth holds: accounts and sessions, once a phone is proven. */
export const ONLINE_AUTH: Readonly<Record<string, readonly Priv[]>> = {
  // A-11b-04: an account is erased 14 days after it was asked, with all its rows
  patient_account: ['SELECT', 'INSERT', 'DELETE'],
  patient_sign_in: ['SELECT', 'INSERT'],
  patient_session: ['SELECT', 'INSERT', 'DELETE'],
  patient_consent: ['SELECT', 'INSERT'],
  patient_device: ['SELECT', 'INSERT', 'DELETE'],
  patient_account_proof: ['SELECT', 'INSERT', 'DELETE'],
  patient_identity_claim: ['SELECT', 'INSERT', 'DELETE'],
  patient_consent_code: ['SELECT', 'INSERT', 'DELETE'],
};

/** What shifa_patient holds: its own account, its device's holds, and reads in a clinic. */
export const PATIENT: Readonly<Record<string, readonly Priv[]>> = {
  patient_person: ['SELECT', 'INSERT', 'DELETE'],
  patient_consent: ['SELECT', 'INSERT'],
  patient_device: ['SELECT'],
  patient_consent_code: ['SELECT', 'INSERT'],
  patient_try: ['SELECT', 'INSERT', 'DELETE'],
  patient_health: ['SELECT', 'INSERT'],
  patient_inbox: ['SELECT', 'INSERT', 'DELETE'],
  patient_favourite: ['SELECT', 'INSERT', 'DELETE'],
  booking_hold: ['SELECT'],
  online_booking: ['SELECT'],
  chart_link: ['SELECT'],
};

const COLUMNS: readonly [role: string, table: string, priv: Priv, columns: string][] = [
  ['shifa_app', 'online_booking', 'UPDATE', 'moves'],
  ['shifa_app', 'chart_link', 'UPDATE', 'patient_id ended_at'],
  [
    'shifa_app',
    'online_chart',
    'UPDATE',
    'similar_id answer answered_at answered_by command_id version',
  ],
  ['shifa_app', 'booking_hold', 'UPDATE', 'released_at used_by'],
  ['shifa_auth', 'patient_account', 'UPDATE', 'phone_e164 retired_at year_misses'],
  // The birth years of the question on a new device; never a name
  [
    'shifa_auth',
    'patient_person',
    'SELECT',
    'id account_id relation birth_date birth_date_estimated',
  ],
  ['shifa_patient', 'patient_account', 'SELECT', 'id phone_e164 earlier_ids'],
  ['shifa_patient', 'booking_hold', 'UPDATE', 'until proven asker_hmac released_at'],
  // Whose, where and when; never the note, nor who booked
  [
    'shifa_patient',
    'appointment',
    'SELECT',
    'tenant_id id patient_id branch_id starts_at ends_at status approval move_of_id',
  ],
  // A-11b-04: a link's standing, what the patient told the clinic, and the queue's alerts
  [
    'shifa_app',
    'chart_link',
    'UPDATE',
    'phone_hmac access why relation linked_by linked_by_user consent_at consent_way consent_by consent_from file_closed_at phone_changed_at merged_from version command_id end_reason ended_by',
  ],
  [
    'shifa_app',
    'chart_link_attempt',
    'UPDATE',
    'phone_tail account_id person_id misses mismatch at patient_id',
  ],
  [
    'shifa_app',
    'health_sharing',
    'UPDATE',
    'account_id patient_id shared said sent_version updated_at',
  ],
  [
    'shifa_app',
    'turn_alert',
    'UPDATE',
    'near travel_minutes near_told leave_told_at until updated_at',
  ],
  ['shifa_app', 'app_news', 'UPDATE', 'due_at'],
  [
    'shifa_app',
    'published_doctor',
    'UPDATE',
    'name_key clinic_key specialty city_ids area_ids nearest_at content refreshed_at',
  ],
  [
    'shifa_auth',
    'patient_account',
    'UPDATE',
    'deletion_asked_at deletes_on deletion_command_id earlier_ids',
  ],
  // ADR-0069: what a reception alone confirmed waits, and the holder's use refuses it
  ['shifa_auth', 'patient_account', 'UPDATE', 'asked_at asked_in refused_at refused_in'],
  ['shifa_auth', 'patient_sign_in', 'UPDATE', 'claim_id waits_since waits_for waits_as'],
  // B-02-11: the clinic of a session goes once the phone itself proved the number
  ['shifa_auth', 'patient_session', 'UPDATE', 'expires_at last_used_at ended_at proven_in'],
  ['shifa_auth', 'patient_device', 'UPDATE', 'push_token'],
  [
    'shifa_auth',
    'patient_account_proof',
    'UPDATE',
    'claim_id identified_at done_at command_id account_id waits_since',
  ],
  [
    'shifa_auth',
    'patient_identity_claim',
    'UPDATE',
    'subject_id state misses command_id decided_in decided_by decided_at',
  ],
  ['shifa_auth', 'patient_consent_code', 'UPDATE', 'used_at used_by used_for used_command_id'],
  ['shifa_patient', 'patient_account', 'SELECT', 'last_near last_travel'],
  ['shifa_patient', 'patient_account', 'UPDATE', 'last_near last_travel'],
  [
    'shifa_patient',
    'patient_person',
    'UPDATE',
    'relation given_name father_name family_name sex birth_date birth_date_estimated version saved_at renamed_at',
  ],
  [
    'shifa_patient',
    'patient_device',
    'UPDATE',
    'model brand sdk app_version push_token permission channel battery live_turn leave_now last_receipt_at updated_at',
  ],
  ['shifa_patient', 'patient_consent_code', 'UPDATE', 'ended_at'],
  [
    'shifa_patient',
    'patient_health',
    'UPDATE',
    'allergies chronic medicines blood version command_id updated_at',
  ],
  ['shifa_patient', 'patient_inbox', 'UPDATE', 'read_at whatsapp'],
  // Which papers an open file has, by id; never their kind, words or doctor
  ['shifa_patient', 'visit', 'SELECT', 'tenant_id id patient_id'],
  ['shifa_patient', 'dental_plan', 'SELECT', 'tenant_id id patient_id'],
  ['shifa_patient', 'clinical_document', 'SELECT', 'tenant_id id patient_id'],
  ['shifa_patient', 'attachment', 'SELECT', 'tenant_id id patient_id hidden_at'],
  [
    'shifa_patient',
    'patient_release',
    'SELECT',
    'tenant_id id subject document_id attachment_id visit_id patient_id plan_id state version at',
  ],
];

export const ONLINE_COLUMN_GRANTS: readonly string[] = COLUMNS.flatMap(
  ([role, table, priv, columns]) => columns.split(' ').map((c) => `${role} ${table}.${c} ${priv}`),
);
