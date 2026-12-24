// The messaging tables of the classification (spec A-09; slice A-09-02), apart from
// classification.ts to keep that file within the length limit; it spreads them in. For the clinic's
// full export (ADR-0062, built in A-12): a clinic takes its opt-ins, verified phones, risk
// acceptances and daily counters; the session, trials, handled events and the platform's stop are plumbing.
import type { TableClassification } from './classification.ts';

const AUTH_ONLY = (table: string, why: string) => ({ [`${table}_auth_all`]: why });
const PLATFORM_READS =
  'the super admin reads each clinic’s session state and daily counters, never its number or a patient’s (columns granted; spec A-09 criterion 31), only in the messaging actions';
const PLATFORM_READS_ONLY =
  'restrictive: even with a tenant set, shifa_platform reads here only in clinic.messaging_viewed, platform.messaging_viewed and the stop actions, and writes nothing';

/**
 * SECURITY DEFINER functions of the messaging jobs (A-09-02, A-09-03): owned by the NOLOGIN role
 * shifa_gateway, which reads a few columns of whatsapp_session, tenant, message, message_task,
 * notice and installment alone; EXECUTE for shifa_app alone. Pinned in test/messaging-policies.test.ts. Signature → what
 * the job does with it.
 */
export const GATEWAY_FUNCTIONS: Readonly<Record<string, string>> = {
  'messages_due(timestamp with time zone,integer)':
    'the clinics with a message due, one a channel never answered for, or one past its 12 months: their ids only; the worker then opens each clinic’s own scope',
  'message_tasks_due(timestamp with time zone,integer)':
    'the clinics with a task past its time, or near it and not told yet, or a notice past its 30 days (A-09-04): their ids only; the worker then opens each clinic’s own scope',
  'installments_due_clinics(date,date)':
    'the clinics with an installment due between two days: their ids only; the worker then asks in each clinic’s own scope what is unpaid',
  'whatsapp_sessions_due(timestamp with time zone,integer)':
    'the clinics whose WhatsApp session was last checked before a time, oldest first: their ids only; the job then opens each clinic’s own scope',
};

export const MESSAGING_TABLES = {
  whatsapp_session: {
    kind: 'tenant',
    roleAccess: {
      whatsapp_session_platform_read: PLATFORM_READS,
      whatsapp_session_platform_only_in_actions: PLATFORM_READS_ONLY,
      whatsapp_session_due_read:
        'shifa_gateway (NOLOGIN) owns whatsapp_sessions_due() (GATEWAY_FUNCTIONS) and reads which clinics are due for a health check through it only (spec A-09 criterion 19)',
    },
  },
  // A-09-03: the switches, the wordings, the messages with their attempts and tasks. A clinic takes
  // its switches, wordings, messages, attempts and tasks with it (ADR-0062).
  message_event: { kind: 'tenant' },
  message_wording_set: { kind: 'tenant', access: 'append-only' },
  message: {
    kind: 'tenant',
    roleAccess: {
      message_due_read:
        'shifa_gateway (NOLOGIN) owns messages_due() (GATEWAY_FUNCTIONS) and messages_waiting_count() (COUNT_FUNCTIONS) and reads the state and times of messages through them only (spec A-09 criteria 19, 46)',
    },
  },
  message_attempt: { kind: 'tenant' },
  message_task: {
    kind: 'tenant',
    roleAccess: {
      message_task_due_read:
        'shifa_gateway (NOLOGIN) owns message_tasks_due() (GATEWAY_FUNCTIONS) and reads the state and times of tasks through it only (spec A-09 criterion 42)',
    },
  },
  // A-09-04: what patients answered goes with the clinic's messages in its export; what members were
  // told of, and read, is plumbing kept 30 days.
  message_reply: { kind: 'tenant' },
  notice: {
    kind: 'tenant',
    roleAccess: {
      notice_old_read:
        'shifa_gateway (NOLOGIN) owns message_tasks_due() (GATEWAY_FUNCTIONS) and reads which clinics hold notices past their 30 days through it only',
    },
  },
  notice_read: { kind: 'tenant' },
  whatsapp_risk_acceptance: { kind: 'tenant', access: 'append-only' },
  whatsapp_opt_in: { kind: 'tenant' },
  verified_phone: { kind: 'tenant' },
  whatsapp_test: { kind: 'tenant' },
  whatsapp_seen: { kind: 'tenant' },
  messaging_daily: {
    kind: 'tenant',
    roleAccess: {
      messaging_daily_platform_read: PLATFORM_READS,
      messaging_daily_platform_only_in_actions: PLATFORM_READS_ONLY,
    },
  },
  messaging_stop: {
    kind: 'tenant',
    access: 'read-only',
    roleAccess: {
      messaging_stop_platform_read:
        'the super admin reads which clinics’ sending is stopped, across clinics (spec A-09 criteria 31, 58)',
      messaging_stop_platform_insert:
        'the super admin stops a clinic’s sending, only in clinic.messaging_stopped (spec A-09 criterion 31)',
      messaging_stop_platform_update:
        'the super admin stops or allows a clinic’s sending again, only in those two actions (spec A-09 criterion 31)',
      messaging_stop_platform_only_in_actions:
        'restrictive: even with a tenant set, shifa_platform reaches stops only in the messaging actions',
    },
  },
  platform_whatsapp: {
    kind: 'global',
    reason:
      'the platform’s own WhatsApp number and the stop of all sending (spec A-09 criteria 31, 46); one row, no clinic data. shifa_app reads only whether all sending is stopped and why',
    roleAccess: {
      platform_whatsapp_auth_read:
        'the verification service gives the platform’s number to the asking device, and the webhook reads the session before anyone is known (spec A-09 criterion 24)',
      platform_whatsapp_auth_update:
        'what the gateway says of the platform’s session: its state, its number once linked and when it was last seen (columns granted)',
      platform_whatsapp_platform_read: 'the super admin’s messaging page (spec A-09 criterion 31)',
      platform_whatsapp_platform_create:
        'the one row is written when the number is first linked or all sending first stopped, only in those actions',
      platform_whatsapp_platform_update:
        'the super admin links and unlinks the platform’s number and stops or allows all sending, only in those actions',
    },
  },
  phone_proof: {
    kind: 'system',
    reason:
      'phones being proven (spec A-09 criteria 24–30): keyed hashes only, before any clinic is known; purged 24 hours after expiry',
    roleAccess: {
      ...AUTH_ONLY(
        'phone_proof',
        'the verification service creates, matches and uses proofs before anyone is signed in',
      ),
      phone_proof_platform_counts:
        'the super admin sees how many proofs of the day succeeded, by state, day and hidden numbers only (columns granted; spec A-09 criterion 31)',
    },
  },
  phone_claim: {
    kind: 'system',
    reason:
      'claims a person’s phone shows at reception (spec A-09 criterion 28), before any clinic is known; purged 24 hours after expiry',
    roleAccess: AUTH_ONLY(
      'phone_claim',
      'a claim is found by its code’s keyed hash and verified once; it names no clinic',
    ),
  },
  platform_inbound: {
    kind: 'system',
    reason:
      'messages to the platform’s number, as keyed hashes only: handled once, answered once, limited by sender; kept one day',
    roleAccess: {
      ...AUTH_ONLY(
        'platform_inbound',
        'the webhook records each message before it is matched, before anyone is known',
      ),
      platform_inbound_platform_counts:
        'the super admin sees how many senders of the day hid their number (columns granted; spec A-09 criterion 31)',
    },
  },
} satisfies TableClassification;
