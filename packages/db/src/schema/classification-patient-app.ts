// The tables of the patient app in the classification (spec A-11b; ADR-0063; slice A-11b-04), apart
// from classification-online.ts to keep each file within the length limit.
import type { TableClassification } from './classification.ts';
import { ONLINE_TABLES } from './classification-online.ts';

const ACCOUNT =
  'of the patient’s one account, outside every clinic (ADR-0063); no clinic data. Neither shifa_app nor shifa_platform reaches it';
const OWN = 'a signed-in patient reaches the rows of their own account only (app.account_id)';
const OPENING =
  'the auth path opens, proves, ends and erases accounts before or after anyone is signed in (spec A-11b criteria 2, 6, 11, 38, 74)';
const LINK_OWNER =
  'shifa_link (NOLOGIN) owns the patients’ lookups across clinics and reads ids, times and states by column through them only (ADR-0063)';
const OWN_FILE =
  'restrictive, beside the clinic’s own policy: shifa_patient reads ids only, through a link of its account whose file is open, and writes none (spec A-11b criteria 6, 25)';

/** Of `patient`, spread into its line. */
export const PATIENT_ACCESS = { patient_link_phones: LINK_OWNER };
export const VISIT_ACCESS = { visit_own_file: OWN_FILE };
export const DOCUMENT_ACCESS = { clinical_document_own_file: OWN_FILE };
export const ATTACHMENT_ACCESS = { attachment_own_file: OWN_FILE };
export const PLAN_ACCESS = { dental_plan_own_file: OWN_FILE };
export const RELEASE_ACCESS = { patient_release_own_file: OWN_FILE };

/** As PATIENT_FUNCTIONS (A-11a-04), pinned with them in test/online-policies.test.ts. */
export const PATIENT_APP_FUNCTIONS: Readonly<Record<string, string>> = {
  'charts_on_my_phone()':
    'shifa_patient: the clinics with a chart on the signed-in account’s own proven number, their ids only; each is then read in its own transaction',
  'app_clinics_due(timestamp with time zone,integer)':
    'shifa_app: the clinics with app news to send or a time to leave to watch, their ids only; the job then opens each clinic’s own scope',
  'clinics_of_account(uuid)':
    'shifa_auth: the clinics that hold a row with an account’s id, their ids only; the erasing then opens each clinic’s own scope',
};

export const PATIENT_APP_TABLES = {
  ...ONLINE_TABLES,
  patient_account: {
    ...ONLINE_TABLES.patient_account,
    roleAccess: {
      ...ONLINE_TABLES.patient_account.roleAccess,
      patient_account_own_alerts: `the alerts last asked for: ${OWN}`,
      patient_account_link_read: `${LINK_OWNER}, and here the signed-in account’s own number alone`,
    },
  },
  patient_device: {
    kind: 'global',
    reason: `the app’s phones and their push addresses, ${ACCOUNT}`,
    roleAccess: { patient_device_auth_all: OPENING, patient_device_own: OWN },
  },
  patient_account_proof: {
    kind: 'system',
    reason:
      'what a proof of a phone is for: another number for the account, or its deletion; it goes with its proof',
    roleAccess: { patient_account_proof_auth_all: OPENING },
  },
  patient_identity_claim: {
    kind: 'system',
    reason:
      'a code for the reception that compares an identity paper with an account: keyed hashes and ids, no name or number',
    roleAccess: { patient_identity_claim_auth_all: OPENING },
  },
  patient_consent_code: {
    kind: 'global',
    reason: `a consent’s six digits as a keyed hash, ten minutes, ${ACCOUNT}`,
    roleAccess: { patient_consent_code_auth_all: OPENING, patient_consent_code_own: OWN },
  },
  patient_try: {
    kind: 'global',
    reason: `attempts of the last hour, ${ACCOUNT}`,
    roleAccess: { patient_try_own: OWN },
  },
  patient_health: {
    kind: 'global',
    reason: `what the patient says of their health, ${ACCOUNT}. A clinic gets a copy only when it is shared with it`,
    roleAccess: { patient_health_own: OWN },
  },
  patient_inbox: {
    kind: 'global',
    reason: `the messages sent to the account, twelve months, ${ACCOUNT}`,
    roleAccess: { patient_inbox_own: OWN },
  },
  patient_favourite: {
    kind: 'global',
    reason: `doctors kept, public names only, ${ACCOUNT}`,
    roleAccess: { patient_favourite_own: OWN },
  },
  published_doctor: {
    kind: 'global',
    reason:
      'the listed doctors strangers search (ADR-0063): public fields and the ids that refresh them; no patient data. shifa_app writes its own clinic’s rows only',
  },
  chart_link_attempt: {
    kind: 'tenant',
    roleAccess: { chart_link_attempt_link_read: LINK_OWNER },
  },
  health_sharing: { kind: 'tenant', roleAccess: { health_sharing_link_read: LINK_OWNER } },
  turn_alert: { kind: 'tenant', roleAccess: { turn_alert_link_read: LINK_OWNER } },
  release_opening: { kind: 'tenant', access: 'append-only' },
  app_news: { kind: 'tenant', roleAccess: { app_news_link_read: LINK_OWNER } },
} satisfies TableClassification;
