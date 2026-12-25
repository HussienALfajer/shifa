// The tables of the patient's account and of booking online in the classification (spec A-11a;
// ADR-0063; slice A-11a-04), apart from classification.ts to keep that file within the length limit.
import type { TableClassification } from './classification.ts';

const ACCOUNT =
  'of the patient’s one account, outside every clinic (ADR-0063); no clinic data. Neither shifa_app nor shifa_platform reaches it';
const OPENING =
  'the auth path opens accounts and sessions once a phone is proven, before any patient is known (spec A-11a criteria 18, 65)';
const OWN = 'a signed-in patient reaches the rows of their own account only (app.account_id)';
const LINK_OWNER =
  'shifa_link (NOLOGIN) owns PATIENT_FUNCTIONS and reads ids, states and times by column through them only (spec A-11a criteria 22, 25; ADR-0063)';

/** Of `appointment`, spread into its line. */
export const APPOINTMENT_ACCESS = {
  appointment_own_account:
    'restrictive: beside the clinic’s own policy, shifa_patient reads only appointments its account booked, moves it asked for, and those of charts linked to it; it writes none (ADR-0063)',
  appointment_link_read: LINK_OWNER,
};

/**
 * SECURITY DEFINER functions of booking online (A-11a-04): owned by the NOLOGIN role shifa_link.
 * Pinned in test/online-policies.test.ts. Signature → who asks and what for.
 */
export const PATIENT_FUNCTIONS: Readonly<Record<string, string>> = {
  'patient_clinics()':
    'shifa_patient: the clinics the signed-in account has a booking or a link in, their ids only; each is then read in its own transaction',
  'account_active_bookings(uuid,timestamp with time zone)':
    'shifa_app: how many bookings to come an account has in all clinics (an integer), for its limit of ten',
  'online_requests_due(timestamp with time zone,integer)':
    'shifa_app: the clinics with a request past its time, their ids only; the job then opens each clinic’s own scope',
};

export const ONLINE_TABLES = {
  patient_account: {
    kind: 'global',
    reason: `the number and the wrong birth years ${ACCOUNT}`,
    roleAccess: { patient_account_auth_all: OPENING, patient_account_own_read: OWN },
  },
  patient_sign_in: {
    kind: 'system',
    reason:
      'the number a patient’s proof opens, the hold that waits and the text agreed to; it goes with its proof, a day after that ends',
    roleAccess: { patient_sign_in_auth_all: OPENING },
  },
  patient_session: {
    kind: 'system',
    reason: 'a patient’s signed-in devices: the hash of a token, no name or number',
    roleAccess: { patient_session_auth_all: OPENING },
  },
  patient_person: {
    kind: 'global',
    reason: `the persons ${ACCOUNT}`,
    roleAccess: {
      patient_person_auth_years:
        'the auth path compares the birth year on a new device (criterion 65): ids, relation and birth date by column, never a name',
      patient_person_own: OWN,
    },
  },
  patient_consent: {
    kind: 'global',
    reason: `which privacy text was agreed to and when, ${ACCOUNT}`,
    roleAccess: { patient_consent_auth_all: OPENING, patient_consent_own: OWN },
  },
  booking_hold: {
    kind: 'global',
    reason:
      'a time somebody is about to book, for minutes: a device’s keyed hash and ids, no person (ADR-0063). shifa_app reaches the holds of its own clinic',
    roleAccess: {
      booking_hold_device_read: 'the device that holds a time asks for it (app.device_hmac)',
      booking_hold_device_change:
        'the device that holds a time prolongs it or leaves it (app.device_hmac)',
    },
  },
  online_booking: {
    kind: 'tenant',
    roleAccess: {
      online_booking_own_account: `restrictive, beside the clinic’s own policy: ${OWN}, and it writes none`,
      online_booking_link_read: LINK_OWNER,
    },
  },
  chart_link: {
    kind: 'tenant',
    roleAccess: {
      chart_link_own_account: `restrictive, beside the clinic’s own policy: ${OWN}, and it writes none`,
      chart_link_link_read: LINK_OWNER,
    },
  },
  online_chart: { kind: 'tenant' },
} satisfies TableClassification;
