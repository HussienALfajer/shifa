// What a clinic keeps of booking online (spec A-11a criteria 20 to 26, 34, 36 to 40; ADR-0063; slice
// A-11a-04). Tenant tables: tenant_id leads every key and index, ENABLE + FORCE RLS, an isolation
// case each; a patient's own role reads only the rows of its account (a restrictive policy each).
// Account and person are ids of the patient's account, outside every clinic: no foreign key, and
// no name of theirs here.
// * online_booking: the online side of one appointment: whose account booked it, for whom, the fee
//   shown then, how often the patient moved it.
// * chart_link: a person of an account and the chart it books on in this clinic.
// * online_chart: a chart that a booking online made: the chart it looks like and what reception
//   said of it.
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { appointment } from './appointments.ts';
import { createdAt } from './columns.ts';
import { patient } from './patients.ts';
import { tenant } from './platform.ts';

const at = (name: string) => timestamp(name, { withTimezone: true });
const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);

/** The fee as the patient saw it (criterion 36); the final one is the clinic's. */
export interface ShownFee {
  kind: 'service' | 'at_clinic';
  name?: string;
  amount?: number;
  currency?: string;
}

export const onlineBooking = pgTable(
  'online_booking',
  {
    tenantId: tenantId(),
    appointmentId: uuid('appointment_id').notNull(),
    accountId: uuid('account_id').notNull(),
    personId: uuid('person_id').notNull(),
    /** For the holder of the account, or for one of the family. */
    forSelf: boolean('for_self').notNull(),
    /** Who booked for someone else, as they wrote it (criterion 34). */
    bookerName: text('booker_name'),
    shownFee: jsonb('shown_fee').$type<ShownFee>().notNull(),
    /** Which privacy text they had agreed to. */
    privacyVersion: integer('privacy_version').notNull(),
    /** Hours before the time until which it is changed online, as when it was booked (14). */
    deadlineHours: integer('deadline_hours').notNull().default(4),
    /** Moves by the patient that took place (criterion 38). */
    moves: integer('moves').notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'online_booking_pkey', columns: [t.tenantId, t.appointmentId] }),
    index('online_booking_tenant_id_account_id_idx').on(t.tenantId, t.accountId),
    foreignKey({
      name: 'online_booking_appointment_fk',
      columns: [t.tenantId, t.appointmentId],
      foreignColumns: [appointment.tenantId, appointment.id],
    }),
    check(
      'online_booking_check',
      sql`${t.moves} between 0 and 3 and ${t.privacyVersion} >= 1
        and (${t.bookerName} is null or char_length(${t.bookerName}) between 1 and 120)
        and (not ${t.forSelf} or ${t.bookerName} is null)
        and octet_length(${t.shownFee}::text) <= 1024`,
    ),
    check('online_booking_deadline_check', sql`${t.deadlineHours} between 0 and 72`),
  ],
);

/** What a link opens: `file` is A-11b's, never given by booking or joining. */
export const LINK_ACCESS = ['appointments', 'file'] as const;
export type LinkAccess = (typeof LINK_ACCESS)[number];

export const chartLink = pgTable(
  'chart_link',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    accountId: uuid('account_id').notNull(),
    personId: uuid('person_id').notNull(),
    patientId: uuid('patient_id').notNull(),
    access: text('access').$type<LinkAccess>().notNull().default('appointments'),
    createdAt: createdAt(),
    endedAt: at('ended_at'),
  },
  (t) => [
    primaryKey({ name: 'chart_link_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('chart_link_person_key')
      .on(t.tenantId, t.accountId, t.personId)
      .where(sql`${t.endedAt} is null`),
    index('chart_link_tenant_id_patient_id_idx').on(t.tenantId, t.patientId),
    foreignKey({
      name: 'chart_link_patient_fk',
      columns: [t.tenantId, t.patientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    check('chart_link_access_check', sql`${t.access} in ('appointments', 'file')`),
  ],
);

export const ONLINE_CHART_ANSWERS = ['joined', 'kept'] as const;
export type OnlineChartAnswer = (typeof ONLINE_CHART_ANSWERS)[number];

export const onlineChart = pgTable(
  'online_chart',
  {
    tenantId: tenantId(),
    patientId: uuid('patient_id').notNull(),
    /** The chart it looks like, found when it was made (criterion 20); null: none. */
    similarId: uuid('similar_id'),
    answer: text('answer').$type<OnlineChartAnswer>(),
    answeredAt: at('answered_at'),
    /** A user id (audit actor; no foreign key). */
    answeredBy: uuid('answered_by'),
    commandId: uuid('command_id'),
    version: integer('version').notNull().default(1),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'online_chart_pkey', columns: [t.tenantId, t.patientId] }),
    index('online_chart_tenant_id_similar_id_idx').on(t.tenantId, t.similarId),
    foreignKey({
      name: 'online_chart_patient_fk',
      columns: [t.tenantId, t.patientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'online_chart_similar_fk',
      columns: [t.tenantId, t.similarId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    check(
      'online_chart_check',
      sql`(${t.answer} is null or ${t.answer} in ('joined', 'kept'))
        and num_nulls(${t.answer}, ${t.answeredAt}, ${t.answeredBy}, ${t.commandId}) in (0, 4)
        and (${t.similarId} is null or ${t.similarId} <> ${t.patientId}) and ${t.version} >= 1`,
    ),
  ],
);
