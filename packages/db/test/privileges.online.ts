// Privileges on the tables of the patient's account and of booking online (A-11a-04, ADR-0063), for
// privileges.test.ts and privileges-columns.test.ts.
import type { Priv } from './privileges.expected.ts';

/** What shifa_app holds: the clinic's rows and the holds of its clinic; no table of an account. */
export const ONLINE_APP: Readonly<Record<string, readonly Priv[]>> = {
  online_booking: ['SELECT', 'INSERT'],
  chart_link: ['SELECT', 'INSERT'],
  online_chart: ['SELECT', 'INSERT'],
  booking_hold: ['SELECT', 'INSERT', 'DELETE'],
};

/** What shifa_auth holds: accounts and sessions, once a phone is proven. */
export const ONLINE_AUTH: Readonly<Record<string, readonly Priv[]>> = {
  patient_account: ['SELECT', 'INSERT'],
  patient_sign_in: ['SELECT', 'INSERT'],
  patient_session: ['SELECT', 'INSERT', 'DELETE'],
  patient_consent: ['SELECT', 'INSERT'],
};

/** What shifa_patient holds: its own account, its device's holds, and reads in a clinic. */
export const PATIENT: Readonly<Record<string, readonly Priv[]>> = {
  patient_person: ['SELECT', 'INSERT'],
  patient_consent: ['SELECT', 'INSERT'],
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
];

export const ONLINE_COLUMN_GRANTS: readonly string[] = COLUMNS.flatMap(
  ([role, table, priv, columns]) => columns.split(' ').map((c) => `${role} ${table}.${c} ${priv}`),
);
