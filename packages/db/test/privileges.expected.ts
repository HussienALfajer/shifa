// Table privileges of shifa_auth and shifa_platform (A-01-01, ADR-0043), kept beside
// privileges.test.ts, which spreads them into its matrix with shifa_app's. Every table not listed:
// none.
import { ONLINE_APP, ONLINE_AUTH, PATIENT } from './privileges.online.ts';
import { PUBLIC_APP } from './privileges.public.ts';

export type Priv =
  | 'SELECT'
  | 'INSERT'
  | 'UPDATE'
  | 'DELETE'
  | 'TRUNCATE'
  | 'REFERENCES'
  | 'TRIGGER';
export const DML: readonly Priv[] = ['SELECT', 'INSERT', 'UPDATE', 'DELETE'];

/** What shifa_app holds on the calls, the screens and the voice (A-05, A-10). */
export const CALLS_APP: Readonly<Record<string, readonly Priv[]>> = {
  // A-05-04: calls (an undo sets `undone_at`), delays (append-only), the room of the day
  queue_call: ['SELECT', 'INSERT', 'UPDATE'],
  queue_delay: ['SELECT', 'INSERT'],
  queue_doctor_room: ['SELECT', 'INSERT', 'UPDATE'],
  // A-05-05: signals waiting for the relay; the relay's functions alone delete or re-time them
  realtime_outbox: ['SELECT', 'INSERT'],
  // A-05-06: a branch's screens, revoked (never deleted)
  queue_screen: ['SELECT', 'INSERT', 'UPDATE'],
  // A-10-03: a branch's voice, its rooms' phrases and its screens' sound changed in place, never
  // deleted; what a screen did with a call written once
  queue_voice: ['SELECT', 'INSERT', 'UPDATE'],
  queue_voice_room: ['SELECT', 'INSERT', 'UPDATE'],
  queue_voice_screen: ['SELECT', 'INSERT', 'UPDATE'],
  queue_call_result: ['SELECT', 'INSERT'],
};

/** What shifa_app holds on the clinical tables (A-07). */
const CLINICAL_APP: Readonly<Record<string, readonly Priv[]>> = {
  // A-07-02: visits and a draft's sections updated in place, never deleted; the replaced texts
  // and the command ids of clinical writes append-only
  visit: ['SELECT', 'INSERT', 'UPDATE'],
  visit_section: ['SELECT', 'INSERT', 'UPDATE'],
  visit_section_revision: ['SELECT', 'INSERT'],
  clinical_command: ['SELECT', 'INSERT'],
  // A-07-03: vitals corrected in place, the replaced values append-only; ranges restored in
  // place and the clinic's settings row, never deleted
  vital_set: ['SELECT', 'INSERT', 'UPDATE'],
  vital_set_revision: ['SELECT', 'INSERT'],
  vital_range: ['SELECT', 'INSERT', 'UPDATE'],
  clinical_setup: ['SELECT', 'INSERT', 'UPDATE'],
  // A-07-04: diagnoses changed and removed while a draft, what they were append-only; problems
  // resolved in place; favourites added and removed. The platform lists by column
  visit_diagnosis: DML,
  visit_diagnosis_revision: ['SELECT', 'INSERT'],
  chart_problem: ['SELECT', 'INSERT', 'UPDATE'],
  doctor_diagnosis_favourite: ['SELECT', 'INSERT', 'DELETE'],
  // A-07-05: history changed and ended in place, never deleted; what it was and its reviews
  // append-only
  history_item: ['SELECT', 'INSERT', 'UPDATE'],
  history_item_revision: ['SELECT', 'INSERT'],
  history_review: ['SELECT', 'INSERT'],
  // A-07-06: follow-ups booked from a visit append-only; a doctor's own phrases, deleted for good
  // once their undo is over, and the platform phrases they hid (own rows only, by policy)
  visit_follow_up: ['SELECT', 'INSERT'],
  // A-09-03: the follow-up a doctor picked, booked or not (append-only)
  visit_follow_up_plan: ['SELECT', 'INSERT'],
  doctor_phrase: DML,
  doctor_hidden_phrase: ['SELECT', 'INSERT', 'DELETE'],
  // A-07-07: what a visit was signed with and its addenda append-only; a notice is marked seen by a
  // column grant (privileges-columns.test.ts)
  visit_service: ['SELECT', 'INSERT'],
  visit_observation: ['SELECT', 'INSERT'],
  visit_condition: ['SELECT', 'INSERT'],
  visit_addendum: ['SELECT', 'INSERT'],
  visit_addendum_notice: ['SELECT', 'INSERT'],
  // A-07-08: the clinic's bucket, uploads on their way and stored files; what changes in place is
  // by column (privileges-columns.test.ts), and a file something uses is never deleted (trigger)
  tenant_storage: ['SELECT', 'INSERT'],
  upload_session: ['SELECT', 'INSERT', 'DELETE'],
  stored_file: ['SELECT', 'INSERT', 'DELETE'],
  // A-07-09: attachments never deleted, what may change by column (privileges-columns.test.ts);
  // the photos of an expense's paper append-only
  attachment: ['SELECT', 'INSERT'],
  cash_movement_photo: ['SELECT', 'INSERT'],
  // A-08-02: a clinic's drugs never deleted, a doctor's favourites removed; what changes in place
  // is by column (privileges-columns.test.ts)
  clinic_drug: ['SELECT', 'INSERT'],
  doctor_drug_favourite: ['SELECT', 'INSERT', 'DELETE'],
  // B-01-02: the dental chart's events are added only; a member's favourites bar is replaced by
  // column (privileges-columns.test.ts)
  tooth_event: ['SELECT', 'INSERT'],
  tooth_merge: ['SELECT', 'INSERT'],
  dental_favourite: ['SELECT', 'INSERT'],
  // B-02-02: a dental plan and its treatments change by column (privileges-columns.test.ts); what was
  // offered and answered is added only
  dental_plan: ['SELECT', 'INSERT'],
  dental_plan_item: ['SELECT', 'INSERT'],
  dental_offer: ['SELECT', 'INSERT'],
  dental_offer_item: ['SELECT', 'INSERT'],
  dental_answer: ['SELECT', 'INSERT'],
  dental_answer_item: ['SELECT', 'INSERT'],
  // B-02-04: following up an answer of the app is written by column; what was booked is added only.
  dental_app_answer: ['SELECT', 'INSERT'],
  dental_item_booking: ['SELECT', 'INSERT'],
  // B-02-07: work, its records, charges and rows to review change by column
  // (privileges-columns.test.ts); what was reduced of an invoice is added only.
  dental_done: ['SELECT', 'INSERT'],
  dental_done_record: ['SELECT', 'INSERT'],
  dental_charge: ['SELECT', 'INSERT'],
  dental_review: ['SELECT', 'INSERT'],
  invoice_line_doctor: ['SELECT', 'INSERT'],
  invoice_reduction: ['SELECT', 'INSERT'],
  invoice_reduction_line: ['SELECT', 'INSERT'],
  // B-02-09: a consent changes by column (privileges-columns.test.ts); the clinic's texts, what a
  // consent names and how the consent of a work stood are added only.
  consent_text: ['SELECT', 'INSERT'],
  dental_consent: ['SELECT', 'INSERT'],
  dental_consent_item: ['SELECT', 'INSERT'],
  dental_done_consent: ['SELECT', 'INSERT'],
  // A-08-02: what documents are printed with; a layout's version is written once
  clinic_branding: ['SELECT', 'INSERT'],
  branch_branding: ['SELECT', 'INSERT'],
  print_layout: ['SELECT', 'INSERT'],
  doctor_print_profile: ['SELECT', 'INSERT'],
  // A-08-03: a prescription's draft and a doctor's templates are deleted by their doctor; an issued
  // document and the counter of numbers never (guards too)
  prescription: ['SELECT', 'INSERT', 'DELETE'],
  prescription_line: ['SELECT', 'INSERT', 'DELETE'],
  prescription_template: ['SELECT', 'INSERT', 'DELETE'],
  clinical_document: ['SELECT', 'INSERT'],
  document_counter: ['SELECT', 'INSERT'],
  // A-08-05: a report's draft and a plan bundle are deleted by their doctor; what applying one added
  // is kept
  report_draft: ['SELECT', 'INSERT', 'DELETE'],
  plan_bundle: ['SELECT', 'INSERT', 'DELETE'],
  plan_bundle_application: ['SELECT', 'INSERT'],
  // A-08-04: the PDF kept with a document (its file by column, once), and its prints
  document_pdf: ['SELECT', 'INSERT'],
  document_print: ['SELECT', 'INSERT'],
  // A-11b-03: what the patient may see, its versions append-only, the owner's settings of the app;
  // what changes in place is by column (RELEASE_COLUMN_GRANTS below)
  patient_release: ['SELECT', 'INSERT'],
  patient_release_version: ['SELECT', 'INSERT'],
  patient_app_setup: ['SELECT', 'INSERT'],
};

/** What shifa_app holds on the messaging tables (A-09-02). */
const MESSAGING_APP: Readonly<Record<string, readonly Priv[]>> = {
  whatsapp_session: ['SELECT', 'INSERT', 'UPDATE'],
  whatsapp_risk_acceptance: ['SELECT', 'INSERT'],
  whatsapp_opt_in: ['SELECT', 'INSERT', 'UPDATE'],
  verified_phone: ['SELECT', 'INSERT', 'UPDATE'],
  whatsapp_test: ['SELECT', 'INSERT', 'UPDATE'],
  whatsapp_seen: ['SELECT', 'INSERT', 'DELETE'],
  messaging_daily: ['SELECT', 'INSERT', 'UPDATE'],
  messaging_stop: ['SELECT'],
  // A-09-03: messages with their attempts and tasks are deleted after 12 months; wordings are kept
  message_event: ['SELECT', 'INSERT', 'UPDATE'],
  message_wording_set: ['SELECT', 'INSERT'],
  message: DML,
  message_attempt: DML,
  message_task: DML,
  // A-09-04: replies are deleted with the messages, notices (and who read them) after 30 days
  message_reply: DML,
  notice: ['SELECT', 'INSERT', 'DELETE'],
  notice_read: ['SELECT', 'INSERT', 'DELETE'],
};

/**
 * A-12-03: approved statements and the payments on them are append-only; a report file's state
 * changes by column (privileges-columns.test.ts), and its row is deleted after its day.
 */
const REPORTS_APP: Readonly<Record<string, readonly Priv[]>> = {
  doctor_statement: ['SELECT', 'INSERT'],
  doctor_statement_line: ['SELECT', 'INSERT'],
  doctor_payout: ['SELECT', 'INSERT'],
  report_file: ['SELECT', 'INSERT', 'DELETE'],
  // A-12-04: an export's line is never deleted, its parts' lines with a run that did not end
  clinic_export: ['SELECT', 'INSERT'],
  clinic_export_part: ['SELECT', 'INSERT', 'DELETE'],
};

/** All of the above, for shifa_app's row in privileges.test.ts. */
export const AREAS_APP = {
  ...CALLS_APP,
  ...CLINICAL_APP,
  ...MESSAGING_APP,
  ...PUBLIC_APP,
  ...ONLINE_APP,
  ...REPORTS_APP,
};

const grants = (role: string, table: string, priv: Priv, columns: readonly string[]) =>
  columns.map((column) => `${role} ${table}.${column} ${priv}`);

/** A-11b-03: a release's subject never changes, only what holds of it (a mouth's chart, B-01-06, in a merge); the settings do in place. */
export const RELEASE_COLUMN_GRANTS: readonly string[] = [
  ...grants('shifa_app', 'patient_app_setup', 'UPDATE', [
    'last_command_id',
    'medical_report',
    'near_default',
    'prescription',
    'referral',
    'self_check_in',
    'sick_leave',
    'updated_at',
    'updated_by',
    'version',
  ]),
  ...grants('shifa_app', 'patient_release', 'UPDATE', [
    'at',
    'by',
    'checked_at',
    'how',
    'patient_id',
    'state',
    'version',
  ]),
];

/** The column grants of the messaging tables (A-09-02), beside privileges-columns.test.ts's list. */
export const MESSAGING_COLUMN_GRANTS: readonly string[] = [
  // The clinic knows whether all sending is stopped and why; never the platform's number.
  ...grants('shifa_app', 'platform_whatsapp', 'SELECT', [
    'id',
    'stop_changed_at',
    'stop_reason',
    'stopped_all',
  ]),
  // What the gateway says of the platform's session; never the stop.
  ...grants('shifa_auth', 'platform_whatsapp', 'UPDATE', [
    'checked_at',
    'gateway_down_at',
    'last_seen_at',
    'linked_at',
    'number_e164',
    'removal_owed',
    'scan_started_at',
    'status',
    'status_at',
    'updated_at',
  ]),
  // Counts of the day: no hash, person or purpose.
  ...grants('shifa_platform', 'phone_proof', 'SELECT', [
    'created_at',
    'expires_at',
    'state',
    'verified_at',
  ]),
  ...grants('shifa_platform', 'platform_inbound', 'SELECT', ['hidden', 'received_at']),
  // A clinic's session without its number or who linked it.
  ...grants('shifa_platform', 'whatsapp_session', 'SELECT', [
    'cause',
    'cause_at',
    'gateway_down_at',
    'last_seen_at',
    'linked_at',
    'needs_resume',
    'paused_until',
    'status',
    'status_at',
    'tenant_id',
  ]),
];

/** A-12-04: what a full export's line and its parts change in place; never who asked or for what. */
export const EXPORT_COLUMN_GRANTS: readonly string[] = [
  ...grants('shifa_app', 'clinic_export', 'UPDATE', [
    'dismissed_by',
    'done',
    'ended_at',
    'ended_by',
    'expires_at',
    'lease_until',
    'progress_pct',
    'purge_owed',
    'queued_at',
    'ready_at',
    'run_id',
    'state',
    'step',
    'total',
  ]),
  ...grants('shifa_app', 'clinic_export_part', 'UPDATE', [
    'bytes',
    'downloaded_at',
    'sha256',
    'wrapped_key',
  ]),
];

export const AUTH_AND_PLATFORM: Readonly<
  Record<string, Readonly<Record<string, readonly Priv[]>>>
> = {
  // A-11a-04 (privileges.online.ts)
  shifa_patient: PATIENT,
  shifa_auth: {
    ...ONLINE_AUTH,
    user: DML,
    session: DML,
    account: DML,
    two_factor: DML,
    verification: DML,
    auth_throttle: DML,
    // A-05-06: TV pairing codes before any clinic is known
    screen_pairing: DML,
    // A-09-02: phones being proven, reception claims and the platform number's messages; the
    // platform's session (what changes by column)
    phone_proof: DML,
    phone_claim: DML,
    platform_inbound: DML,
    platform_whatsapp: ['SELECT'],
    tenant: ['SELECT'],
    membership: ['SELECT'],
    setup_link: ['SELECT'],
    audit_event: ['INSERT'],
    platform_admin: ['SELECT'],
    // A-02-04: platform values, and each clinic's idle sign-out (column SELECT below)
    platform_setting_value: ['SELECT'],
    // A-02-05: the grant of a hand-off or of the signed-in super admin (policies); UPDATE by
    // column only (below)
    support_access_grant: ['SELECT'],
  },
  shifa_platform: {
    tenant: ['SELECT', 'INSERT', 'UPDATE'],
    deployment_route: ['SELECT', 'INSERT', 'UPDATE'],
    organization: ['INSERT'],
    branch: ['INSERT'],
    audit_event: ['INSERT'],
    // A-01-03: the owner at clinic creation (create-only policies), super admins (seed only)
    membership: ['INSERT'],
    role_assignment: ['INSERT'],
    setup_link: ['INSERT'],
    platform_admin: ['INSERT'],
    // A-02-02: overrides and their history, inside a clinic in entitlement actions (policies)
    plan: ['SELECT'],
    plan_feature: ['SELECT'],
    addon: ['SELECT'],
    tenant_addon: ['SELECT'],
    tenant_override: DML,
    tenant_override_event: ['SELECT', 'INSERT'],
    // A-02-03: the super admin sets flags and their selected clinics (flag actions, policies)
    feature_flag: ['SELECT', 'INSERT', 'UPDATE'],
    feature_flag_tenant: ['SELECT', 'INSERT', 'DELETE'],
    // A-02-04: a clinic's values, locked or unlocked, in setting actions (policies); UPDATE by
    // column only (below), never a value's clinic, scope or key
    platform_setting_value: ['SELECT'],
    setting_value: ['SELECT', 'INSERT', 'DELETE'],
    // A-02-05: opens grants in support actions (policies); SELECT and UPDATE by column (below)
    support_access_grant: ['INSERT'],
    // A-02-06: adds cities and areas (place actions, policies); UPDATE by column only (below);
    // never DELETE
    city: ['SELECT', 'INSERT'],
    area: ['SELECT', 'INSERT'],
    // A-02-07: announcements and their clinics (announcement actions, policies; UPDATE by
    // column, below; never an announcement deleted), and every clinic's counters (read only)
    announcement: ['SELECT', 'INSERT'],
    announcement_target: ['SELECT', 'INSERT', 'DELETE'],
    usage_daily: ['SELECT'],
    // A-07-04: reviews, enablings and hidings of the platform's clinical lists (clinical list
    // actions, policies); never changed or deleted
    clinical_list_review: ['SELECT', 'INSERT'],
    clinical_list_change: ['SELECT', 'INSERT'],
    // A-11a-02: doctors' verifications and papers in verification actions, a clinic's address and
    // published branches' places in theirs (policies); UPDATE by column only (above)
    doctor_verification: ['SELECT'],
    doctor_profile: ['SELECT'],
    verification_paper: ['SELECT'],
    public_address: ['SELECT', 'INSERT'],
    branch_place_check: ['SELECT'],
    // A-09-02: the platform's number and the stop of all sending, a clinic's stop, and each clinic's
    // daily counters (read only); a clinic's session state by column
    platform_whatsapp: ['SELECT', 'INSERT', 'UPDATE'],
    messaging_stop: ['SELECT', 'INSERT', 'UPDATE'],
    messaging_daily: ['SELECT'],
    // A-10-02: voice packs (voice pack actions, policies): an upload is deleted once over; a pack's
    // check and an upload's content by column (privileges-columns.test.ts); the rest append-only
    voice_pack_upload: ['SELECT', 'INSERT', 'DELETE'],
    voice_pack: ['SELECT', 'INSERT'],
    voice_clip_audio: ['SELECT', 'INSERT'],
    voice_pack_clip: ['SELECT', 'INSERT'],
    voice_clip_mark: ['SELECT', 'INSERT'],
    voice_pack_release: ['SELECT', 'INSERT'],
  },
};
