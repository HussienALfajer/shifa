// What patients answered and what members are told of (spec A-09 criteria 17, 18, 23, 40-43, 56;
// slice A-09-04). Tenant tables: tenant_id leads every key and index, ENABLE + FORCE RLS, an
// isolation case each.
// * message_reply: an answer to a reminder that a person must decide: its kind, its appointment and
//   its time. What the patient wrote is never kept (criterion 18). One open reply per appointment
//   and kind; a dealt one keeps who and how. Kept 12 months, as the messages.
// * notice: something members may act on; who sees it is decided when it is read, by permission and
//   branch. No name: the reply's appointment gives it to who may see the chart. Kept 30 days.
// * notice_read: which member read which notice; gone with it.
import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { appointment } from './appointments.ts';
import { message } from './messages.ts';
import { tenant } from './platform.ts';
import { branch, membership } from './tenancy.ts';

const at = (name: string) => timestamp(name, { withTimezone: true });
const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const oneOf = (values: readonly string[]) => sql.raw(values.map((v) => `'${v}'`).join(', '));

export const MESSAGE_REPLY_KINDS = ['cancel_request', 'unclear', 'late'] as const;
export type MessageReplyKind = (typeof MESSAGE_REPLY_KINDS)[number];

export const MESSAGE_REPLY_OUTCOMES = [
  'cancelled',
  'confirmed',
  'kept',
  'seen',
  'moved',
  'arrived',
  'ended',
] as const;
export type MessageReplyOutcome = (typeof MESSAGE_REPLY_OUTCOMES)[number];

export const messageReply = pgTable(
  'message_reply',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    kind: text('kind').$type<MessageReplyKind>().notNull(),
    branchId: uuid('branch_id').notNull(),
    appointmentId: uuid('appointment_id').notNull(),
    /** The message it answers; null when no reminder was sent. */
    messageId: uuid('message_id'),
    /** The appointment's time then: once per time, an unclear answer is not told again. */
    subjectAt: at('subject_at').notNull(),
    /** When the patient wrote, by WhatsApp's clock. */
    at: at('at').notNull(),
    /** Null while it is open. */
    outcome: text('outcome').$type<MessageReplyOutcome>(),
    /** The member (a membership id); null when the patient's next answer closed it. */
    handledBy: uuid('handled_by'),
    handledAt: at('handled_at'),
    commandId: uuid('command_id'),
  },
  (t) => [
    primaryKey({ name: 'message_reply_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('message_reply_open_key')
      .on(t.tenantId, t.appointmentId, t.kind)
      .where(sql`${t.outcome} is null`),
    index('message_reply_tenant_id_branch_id_open_idx')
      .on(t.tenantId, t.branchId)
      .where(sql`${t.outcome} is null`),
    index('message_reply_tenant_id_appointment_id_idx').on(t.tenantId, t.appointmentId),
    index('message_reply_tenant_id_message_id_idx').on(t.tenantId, t.messageId),
    index('message_reply_tenant_id_at_idx').on(t.tenantId, t.at),
    foreignKey({
      name: 'message_reply_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    foreignKey({
      name: 'message_reply_appointment_fk',
      columns: [t.tenantId, t.appointmentId],
      foreignColumns: [appointment.tenantId, appointment.id],
    }),
    foreignKey({
      name: 'message_reply_message_fk',
      columns: [t.tenantId, t.messageId],
      foreignColumns: [message.tenantId, message.id],
    }),
    foreignKey({
      name: 'message_reply_handled_by_fk',
      columns: [t.tenantId, t.handledBy],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    check('message_reply_kind_check', sql`${t.kind} in (${oneOf(MESSAGE_REPLY_KINDS)})`),
    check('message_reply_outcome_check', sql`${t.outcome} in (${oneOf(MESSAGE_REPLY_OUTCOMES)})`),
    check(
      'message_reply_handled_check',
      sql`(${t.outcome} is null) = (${t.handledAt} is null) and (${t.handledBy} is null or ${t.outcome} is not null)`,
    ),
  ],
);

export const NOTICE_KINDS = [
  'cancel_request',
  'unclear_reply',
  'late_reply',
  'tasks_due',
  'whatsapp_paused',
  'whatsapp_unlinked',
  'whatsapp_unseen',
  // A-11a-04: what patients do online, and what the platform decided of a doctor (theirs alone)
  'online_booking',
  'booking_request',
  'online_move',
  'online_cancel',
  'verification_decided',
  'licence_ending',
] as const;
export type NoticeKindKey = (typeof NOTICE_KINDS)[number];

export const notice = pgTable(
  'notice',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    kind: text('kind').$type<NoticeKindKey>().notNull(),
    /** Null for the clinic's own WhatsApp, which its owners hear of. */
    branchId: uuid('branch_id'),
    replyId: uuid('reply_id'),
    /** A-11a-04: the appointment a patient booked, moved or cancelled online. */
    appointmentId: uuid('appointment_id'),
    /** A-11a-04: the one member it is for. */
    memberId: uuid('member_id'),
    at: at('at').notNull(),
    /** How many tasks are near their time. */
    count: integer('count').notNull().default(1),
    /** The soonest of them. */
    soonestAt: at('soonest_at'),
  },
  (t) => [
    primaryKey({ name: 'notice_pkey', columns: [t.tenantId, t.id] }),
    index('notice_tenant_id_at_idx').on(t.tenantId, t.at),
    index('notice_tenant_id_reply_id_idx').on(t.tenantId, t.replyId),
    foreignKey({
      name: 'notice_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    foreignKey({
      name: 'notice_reply_fk',
      columns: [t.tenantId, t.replyId],
      foreignColumns: [messageReply.tenantId, messageReply.id],
    }),
    foreignKey({
      name: 'notice_appointment_fk',
      columns: [t.tenantId, t.appointmentId],
      foreignColumns: [appointment.tenantId, appointment.id],
    }),
    foreignKey({
      name: 'notice_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    check(
      'notice_online_check',
      sql`(${t.appointmentId} is not null)
          = (${t.kind} in ('online_booking', 'booking_request', 'online_move', 'online_cancel'))
        and (${t.memberId} is not null) = (${t.kind} in ('verification_decided', 'licence_ending'))`,
    ),
    check('notice_kind_check', sql`${t.kind} in (${oneOf(NOTICE_KINDS)})`),
    check('notice_count_check', sql`${t.count} > 0`),
    check(
      'notice_subject_check',
      sql`case when ${t.kind} like 'whatsapp%' then ${t.branchId} is null and ${t.replyId} is null
        when ${t.kind} in ('verification_decided', 'licence_ending')
          then ${t.branchId} is null and ${t.replyId} is null
        when ${t.kind} in ('tasks_due', 'online_booking', 'booking_request', 'online_move',
          'online_cancel') then ${t.branchId} is not null and ${t.replyId} is null
        else ${t.branchId} is not null and ${t.replyId} is not null end`,
    ),
  ],
);

export const noticeRead = pgTable(
  'notice_read',
  {
    tenantId: tenantId(),
    noticeId: uuid('notice_id').notNull(),
    memberId: uuid('member_id').notNull(),
    readAt: at('read_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'notice_read_pkey', columns: [t.tenantId, t.noticeId, t.memberId] }),
    index('notice_read_tenant_id_member_id_idx').on(t.tenantId, t.memberId),
    foreignKey({
      name: 'notice_read_notice_fk',
      columns: [t.tenantId, t.noticeId],
      foreignColumns: [notice.tenantId, notice.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'notice_read_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
  ],
);
