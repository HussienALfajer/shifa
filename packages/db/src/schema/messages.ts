// Patients' messages (spec A-09 criteria 1–10, 14, 16, 19, 20, 35, 38; slice A-09-03; ADR-0064).
// Tenant tables: tenant_id leads every key and index, ENABLE + FORCE RLS, an isolation case each.
// * message_event: the clinic's switch per event; no row yet means Shifa's own choice.
// * message_wording_set: the clinic's wordings of an event, a new row per save (append-only), so a
//   message's text can be built again from the version it was sent with.
// * message: one per appointment, event and appointment time (`key`), and the queue itself: the
//   worker sends the rows that are due. Ids, times and states only: never a name, a phone or a text.
// * message_attempt: one per channel tried, with the phone it went to and the ticks that came back.
//   Kept 12 months with its message, then only messaging_daily remains.
// * message_task: a message no channel carried, for a member to send by hand (list in A-09-04).
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { appointment } from './appointments.ts';
import { visit } from './clinical.ts';
import { createdAt, E164_CHECK, updatedAt } from './columns.ts';
import { patient } from './patients.ts';
import { tenant } from './platform.ts';
import { queueDelay } from './queue-calls.ts';
import { branch, membership } from './tenancy.ts';

const at = (name: string) => timestamp(name, { withTimezone: true });
const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const oneOf = (values: readonly string[]) => sql.raw(values.map((v) => `'${v}'`).join(', '));

export const MESSAGE_EVENT_KEYS = [
  'booked',
  'moved',
  'cancelled',
  'reminder',
  'reminder_soon',
  'delay',
  'delay_cleared',
  'follow_up',
  'installment',
  // A-11a-04: what became of a booking or a move the patient asked for online; no switch
  'request_accepted',
  'request_declined',
  'request_unanswered',
] as const;
export type MessageEventKey = (typeof MESSAGE_EVENT_KEYS)[number];

/** `sending`: handed to a channel that has not answered; nobody else may take it. */
export const MESSAGE_ROW_STATES = [
  'waiting',
  'sending',
  'sent',
  'delivered',
  'read',
  'failed',
  'maybe',
  'dropped',
  'manual',
  'called',
] as const;
export type MessageRowState = (typeof MESSAGE_ROW_STATES)[number];

export const MESSAGE_CHANNELS = ['inbox', 'push', 'whatsapp', 'manual', 'call'] as const;
export type MessageChannel = (typeof MESSAGE_CHANNELS)[number];

/** Why a member must send it, or call. */
export const TASK_REASONS = [
  'no_opt_in',
  'opted_out',
  'failed',
  'maybe_sent',
  'whatsapp_stopped',
  'too_late',
  'no_reply',
] as const;
export type TaskReason = (typeof TASK_REASONS)[number];

/** Why a message was never sent: what it said is no longer so, or nobody is to hear of it. */
export const DROP_REASONS = [
  'changed',
  'expired',
  'event_off',
  'replaced',
  'settled',
  'clinic_suspended',
  'told_at_booking',
  // A member decided that it is not sent (A-09-04).
  'dismissed',
] as const;
export type DropReason = (typeof DROP_REASONS)[number];

export const messageEvent = pgTable(
  'message_event',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    event: text('event').$type<MessageEventKey>().notNull(),
    isOn: boolean('is_on').notNull(),
    /** Rises with each switch; the list's version is their sum. */
    version: integer('version').notNull().default(0),
    /** The last switch: repeated, it changes nothing. */
    commandId: uuid('command_id'),
    changedBy: uuid('changed_by'),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'message_event_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('message_event_tenant_id_event_key').on(t.tenantId, t.event),
    check('message_event_event_check', sql`${t.event} in (${oneOf(MESSAGE_EVENT_KEYS)})`),
    check('message_event_locked_check', sql`${t.isOn} or ${t.event} not in ('moved', 'cancelled')`),
    check('message_event_version_check', sql`${t.version} >= 0`),
  ],
);

export const messageWordingSet = pgTable(
  'message_wording_set',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    event: text('event').$type<MessageEventKey>().notNull(),
    version: integer('version').notNull(),
    items: text('items').array().notNull(),
    commandId: uuid('command_id').notNull(),
    createdBy: uuid('created_by').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'message_wording_set_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('message_wording_set_tenant_id_event_version_key').on(
      t.tenantId,
      t.event,
      t.version,
    ),
    uniqueIndex('message_wording_set_tenant_id_command_id_key').on(t.tenantId, t.commandId),
    check('message_wording_set_event_check', sql`${t.event} in (${oneOf(MESSAGE_EVENT_KEYS)})`),
    check(
      'message_wording_set_items_check',
      sql`${t.version} > 0 and cardinality(${t.items}) between 1 and 5 and array_position(${t.items}, null) is null and char_length(array_to_string(${t.items}, '')) <= 2500`,
    ),
  ],
);

export const message = pgTable(
  'message',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    event: text('event').$type<MessageEventKey>().notNull(),
    /** The appointment, event and time it is of: the same thing never reaches a patient twice. */
    key: text('key').notNull(),
    patientId: uuid('patient_id').notNull(),
    branchId: uuid('branch_id').notNull(),
    doctorMemberId: uuid('doctor_member_id'),
    appointmentId: uuid('appointment_id'),
    visitId: uuid('visit_id'),
    delayId: uuid('delay_id'),
    /** The appointment's time that the message speaks of. */
    subjectAt: at('subject_at'),
    /** A number's place and its expected time, for a booking without a time of its own. */
    queueNumber: integer('queue_number'),
    expectedAt: at('expected_at'),
    /** The day a follow-up or an installment is due. */
    dueDay: date('due_day', { mode: 'string' }),
    /** The wording it was sent with; null until it leaves. */
    wordingVersion: integer('wording_version'),
    wordingIndex: smallint('wording_index'),
    state: text('state').$type<MessageRowState>().notNull().default('waiting'),
    channel: text('channel').$type<MessageChannel>(),
    reason: text('reason').$type<TaskReason | DropReason>(),
    /** Higher first (a delay before the rest). */
    priority: smallint('priority').notNull().default(0),
    /** Not before `due_at`; after `latest_at` it goes to a member or is dropped. */
    dueAt: at('due_at').notNull(),
    latestAt: at('latest_at').notNull(),
    /** What it says is over then: nobody needs it, by hand either. */
    endsAt: at('ends_at').notNull(),
    sentAt: at('sent_at'),
    deliveredAt: at('delivered_at'),
    readAt: at('read_at'),
    /** The member's command that asked for it (A-09-04): repeated, it writes nothing. */
    commandId: uuid('command_id'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'message_pkey', columns: [t.tenantId, t.id] }),
    index('message_tenant_id_command_id_idx')
      .on(t.tenantId, t.commandId)
      .where(sql`${t.commandId} is not null`),
    index('message_tenant_id_visit_id_idx')
      .on(t.tenantId, t.visitId)
      .where(sql`${t.visitId} is not null`),
    uniqueIndex('message_tenant_id_key_key').on(t.tenantId, t.key),
    // The worker's queue, and the list of clinics with something due.
    index('message_tenant_id_due_at_waiting_idx')
      .on(t.tenantId, t.dueAt)
      .where(sql`${t.state} = 'waiting'`),
    index('message_tenant_id_updated_at_sending_idx')
      .on(t.tenantId, t.updatedAt)
      .where(sql`${t.state} = 'sending'`),
    index('message_tenant_id_ends_at_idx').on(t.tenantId, t.endsAt),
    index('message_tenant_id_patient_id_created_at_idx').on(t.tenantId, t.patientId, t.createdAt),
    index('message_tenant_id_appointment_id_idx').on(t.tenantId, t.appointmentId),
    index('message_tenant_id_delay_id_idx').on(t.tenantId, t.delayId),
    foreignKey({
      name: 'message_patient_fk',
      columns: [t.tenantId, t.patientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'message_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    foreignKey({
      name: 'message_doctor_fk',
      columns: [t.tenantId, t.doctorMemberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'message_appointment_fk',
      columns: [t.tenantId, t.appointmentId],
      foreignColumns: [appointment.tenantId, appointment.id],
    }),
    foreignKey({
      name: 'message_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    foreignKey({
      name: 'message_delay_fk',
      columns: [t.tenantId, t.delayId],
      foreignColumns: [queueDelay.tenantId, queueDelay.id],
    }),
    check('message_event_check', sql`${t.event} in (${oneOf(MESSAGE_EVENT_KEYS)})`),
    check('message_key_check', sql`char_length(${t.key}) between 1 and 200`),
    check('message_state_check', sql`${t.state} in (${oneOf(MESSAGE_ROW_STATES)})`),
    check('message_channel_check', sql`${t.channel} in (${oneOf(MESSAGE_CHANNELS)})`),
    check(
      'message_reason_check',
      sql`${t.reason} in (${oneOf([...TASK_REASONS, ...DROP_REASONS])})`,
    ),
    check(
      'message_wording_check',
      sql`(${t.wordingVersion} is null) = (${t.wordingIndex} is null) and ${t.wordingVersion} >= 0 and ${t.wordingIndex} between 0 and 4`,
    ),
    // What each event speaks of.
    check(
      'message_subject_check',
      sql`case ${t.event} when 'installment' then ${t.dueDay} is not null and ${t.appointmentId} is null
        when 'follow_up' then ${t.dueDay} is not null and ${t.visitId} is not null
        else ${t.appointmentId} is not null and ${t.subjectAt} is not null and ${t.doctorMemberId} is not null end`,
    ),
  ],
);

export const MESSAGE_ATTEMPT_STATES = [
  'waiting',
  'sent',
  'delivered',
  'read',
  'failed',
  'maybe',
  'dropped',
] as const;
export type MessageAttemptState = (typeof MESSAGE_ATTEMPT_STATES)[number];

export const messageAttempt = pgTable(
  'message_attempt',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    messageId: uuid('message_id').notNull(),
    channel: text('channel').$type<MessageChannel>().notNull(),
    state: text('state').$type<MessageAttemptState>().notNull(),
    /** Why this channel did not carry it: a task's reason, or the channel's own word. */
    reason: text('reason'),
    /** Where it went: the chart's number at that moment. */
    phoneE164: text('phone_e164'),
    /** The part of WhatsApp's message id that its ticks share, or the push service's id. */
    messageKey: text('message_key'),
    startedAt: at('started_at').notNull(),
    sentAt: at('sent_at'),
    deliveredAt: at('delivered_at'),
    readAt: at('read_at'),
    /** WhatsApp said it failed: a tick from the phone afterwards takes that back. */
    failedAt: at('failed_at'),
  },
  (t) => [
    primaryKey({ name: 'message_attempt_pkey', columns: [t.tenantId, t.id] }),
    index('message_attempt_tenant_id_message_id_idx').on(t.tenantId, t.messageId),
    index('message_attempt_tenant_id_message_key_idx').on(t.tenantId, t.messageKey),
    // The hourly cap counts what left the clinic's number.
    index('message_attempt_tenant_id_channel_started_at_idx').on(
      t.tenantId,
      t.channel,
      t.startedAt,
    ),
    foreignKey({
      name: 'message_attempt_message_fk',
      columns: [t.tenantId, t.messageId],
      foreignColumns: [message.tenantId, message.id],
    }),
    check('message_attempt_channel_check', sql`${t.channel} in (${oneOf(MESSAGE_CHANNELS)})`),
    check('message_attempt_state_check', sql`${t.state} in (${oneOf(MESSAGE_ATTEMPT_STATES)})`),
    check('message_attempt_reason_check', sql`${t.reason} ~ '^[a-z_]{1,40}$'`),
    check('message_attempt_phone_check', sql`${t.phoneE164} ~ ${sql.raw(E164_CHECK)}`),
    check('message_attempt_message_key_check', sql`${t.messageKey} ~ '^[0-9A-Za-z_:%/.-]{1,200}$'`),
  ],
);

export const MESSAGE_TASK_STATES = ['open', 'done', 'dismissed', 'closed'] as const;
export type MessageTaskState = (typeof MESSAGE_TASK_STATES)[number];
export const MESSAGE_TASK_WAYS = ['whatsapp', 'call'] as const;

export const messageTask = pgTable(
  'message_task',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    messageId: uuid('message_id').notNull(),
    branchId: uuid('branch_id').notNull(),
    reason: text('reason').$type<TaskReason>().notNull(),
    state: text('state').$type<MessageTaskState>().notNull().default('open'),
    /** It closes by itself when its appointment or due date passes. */
    closesAt: at('closes_at').notNull(),
    /** A-09-04: the member who opened it (a membership id), so that a second one sees that. */
    takenBy: uuid('taken_by'),
    takenAt: at('taken_at'),
    /** Who sent it by hand, called, or put it aside. */
    handledBy: uuid('handled_by'),
    handledAt: at('handled_at'),
    way: text('way').$type<(typeof MESSAGE_TASK_WAYS)[number]>(),
    /** The last command: repeated, it changes nothing. */
    commandId: uuid('command_id'),
    /** When the branch was told that its time is near. */
    noticedAt: at('noticed_at'),
    version: integer('version').notNull().default(1),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'message_task_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('message_task_tenant_id_message_id_key').on(t.tenantId, t.messageId),
    index('message_task_tenant_id_branch_id_closes_at_open_idx')
      .on(t.tenantId, t.branchId, t.closesAt)
      .where(sql`${t.state} = 'open'`),
    foreignKey({
      name: 'message_task_message_fk',
      columns: [t.tenantId, t.messageId],
      foreignColumns: [message.tenantId, message.id],
    }),
    foreignKey({
      name: 'message_task_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    check('message_task_reason_check', sql`${t.reason} in (${oneOf(TASK_REASONS)})`),
    check('message_task_state_check', sql`${t.state} in (${oneOf(MESSAGE_TASK_STATES)})`),
    check('message_task_version_check', sql`${t.version} > 0`),
    foreignKey({
      name: 'message_task_taken_by_fk',
      columns: [t.tenantId, t.takenBy],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'message_task_handled_by_fk',
      columns: [t.tenantId, t.handledBy],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    check(
      'message_task_taken_check',
      sql`(${t.takenBy} is null) = (${t.takenAt} is null) and (${t.handledBy} is null) = (${t.handledAt} is null)`,
    ),
    check(
      'message_task_way_check',
      sql`${t.way} in (${oneOf(MESSAGE_TASK_WAYS)}) and (${t.way} is null or ${t.state} = 'done')`,
    ),
  ],
);
