// What reception works with beside a dental plan (spec B-02a criteria 17 to 20, 23, 25; slice
// B-02-04). Tenant tables: tenant_id leads every key and index, ENABLE + FORCE RLS with the tenant
// policy (custom migration), an isolation case each.
// * dental_app_answer: an answer that came from the patient's app: whose account, for whom, from
//   which session, under which command, and whether a member has followed it up. The answer itself is
//   a `dental_answer`, which nobody changes; here only «تمت متابعته» is written, once.
// * dental_item_booking: a treatment that an appointment was booked for. Append-only: whether it is
//   booked now is read from the appointment, so cancelling, missing or ending it frees the treatment.
// Account, person and session are ids of the patient's account, outside every clinic: no foreign key.
import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { appointment } from './appointments.ts';
import { SHA256_HEX_CHECK } from './columns.ts';
import { dentalAnswer, dentalPlan, dentalPlanItem } from './dental-plans.ts';
import { tenant } from './platform.ts';

/** «قفل ملفي الطبي» as the phone said it: switched off, or passed again before this answer. */
export const APP_LOCKS = ['off', 'proven'] as const;
export type AppLockName = (typeof APP_LOCKS)[number];

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const at = (name: string) => timestamp(name, { withTimezone: true });

export const dentalAppAnswer = pgTable(
  'dental_app_answer',
  {
    tenantId: tenantId(),
    answerId: uuid('answer_id').notNull(),
    planId: uuid('plan_id').notNull(),
    accountId: uuid('account_id').notNull(),
    personId: uuid('person_id').notNull(),
    /** The phone: the session it was signed in with. */
    sessionId: uuid('session_id').notNull(),
    commandId: uuid('command_id').notNull(),
    /** Keyed hash of what was sent: the command answers that only. */
    body: text('body').notNull(),
    lock: text('lock').$type<AppLockName>().notNull(),
    handledAt: at('handled_at'),
    /** A user id (audit actor; no foreign key). */
    handledBy: uuid('handled_by'),
    handledCommandId: uuid('handled_command_id'),
  },
  (t) => [
    primaryKey({ name: 'dental_app_answer_pkey', columns: [t.tenantId, t.answerId] }),
    unique('dental_app_answer_tenant_id_account_id_command_id_key').on(
      t.tenantId,
      t.accountId,
      t.commandId,
    ),
    index('dental_app_answer_tenant_id_plan_id_idx').on(t.tenantId, t.planId),
    index('dental_app_answer_tenant_id_waiting_idx')
      .on(t.tenantId, t.planId)
      .where(sql`${t.handledAt} is null`),
    foreignKey({
      name: 'dental_app_answer_answer_fk',
      columns: [t.tenantId, t.answerId],
      foreignColumns: [dentalAnswer.tenantId, dentalAnswer.id],
    }),
    foreignKey({
      name: 'dental_app_answer_plan_fk',
      columns: [t.tenantId, t.planId],
      foreignColumns: [dentalPlan.tenantId, dentalPlan.id],
    }),
    check(
      'dental_app_answer_check',
      sql`${t.body} ~ ${sql.raw(SHA256_HEX_CHECK)} and ${t.lock} in (${sql.raw(APP_LOCKS.map((l) => `'${l}'`).join(', '))}) and num_nulls(${t.handledAt}, ${t.handledBy}, ${t.handledCommandId}) in (0, 3)`,
    ),
  ],
);

export const dentalItemBooking = pgTable(
  'dental_item_booking',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    planId: uuid('plan_id').notNull(),
    itemId: uuid('item_id').notNull(),
    appointmentId: uuid('appointment_id').notNull(),
    bookedBy: uuid('booked_by').notNull(),
    bookedAt: at('booked_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'dental_item_booking_pkey', columns: [t.tenantId, t.id] }),
    unique('dental_item_booking_tenant_id_appointment_id_item_id_key').on(
      t.tenantId,
      t.appointmentId,
      t.itemId,
    ),
    index('dental_item_booking_tenant_id_plan_id_idx').on(t.tenantId, t.planId),
    foreignKey({
      name: 'dental_item_booking_item_fk',
      columns: [t.tenantId, t.itemId],
      foreignColumns: [dentalPlanItem.tenantId, dentalPlanItem.id],
    }),
    foreignKey({
      name: 'dental_item_booking_plan_fk',
      columns: [t.tenantId, t.planId],
      foreignColumns: [dentalPlan.tenantId, dentalPlan.id],
    }),
    foreignKey({
      name: 'dental_item_booking_appointment_fk',
      columns: [t.tenantId, t.appointmentId],
      foreignColumns: [appointment.tenantId, appointment.id],
    }),
  ],
);
