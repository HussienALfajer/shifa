// What a clinic keeps for the patient app (spec A-11b criteria 7, 16 to 18, 27, 47, 57, 59, 66, 73;
// ADR-0063; slice A-11b-04). Tenant tables: tenant_id leads every key and index, ENABLE + FORCE RLS,
// an isolation case each. Accounts and persons are ids of the patient's account: no foreign key.
// The links themselves are chart_link (online-booking.ts).
// * chart_link_attempt: an account that tried to match a chart and did not: how often in a row, by
//   the chart and the proven phone (a keyed hash), so a new account on the same phone goes on from
//   there; what differed, and three digits for the reception that settles it.
// * health_sharing: whether a person's own health answers go to this clinic.
// * turn_alert: one account's wish for one appointment: how near, and minutes of travel.
// * release_opening: that an account opened one version of a paper, the first time it did.
// * app_news: news for the app written with what caused it, sent a moment later; codes and ids only.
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
  smallint,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { appointment } from './appointments.ts';
import { NEAR_DISTANCES, patientRelease } from './clinical-releases.ts';
import { createdAt, SHA256_HEX_CHECK, updatedAt } from './columns.ts';
import { chartLink } from './online-booking.ts';
import { patient } from './patients.ts';
import { tenant } from './platform.ts';

const at = (name: string) => timestamp(name, { withTimezone: true });
const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));
const near = sql.raw(NEAR_DISTANCES.join(', '));
const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);

/** Attempts in a row before only the reception can link the chart. */
export const LINK_TRIES = 3;
export const LINK_MISMATCHES = ['birth_year', 'sex', 'name'] as const;
export type LinkMismatch = (typeof LINK_MISMATCHES)[number];

export const chartLinkAttempt = pgTable(
  'chart_link_attempt',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    patientId: uuid('patient_id').notNull(),
    phoneHmac: text('phone_hmac').notNull(),
    phoneTail: text('phone_tail').notNull(),
    /** The last account and person that tried, for the reception's link. */
    accountId: uuid('account_id').notNull(),
    personId: uuid('person_id').notNull(),
    misses: integer('misses').notNull(),
    mismatch: text('mismatch').$type<LinkMismatch>().notNull(),
    at: at('at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'chart_link_attempt_pkey', columns: [t.tenantId, t.id] }),
    unique('chart_link_attempt_tenant_id_patient_id_phone_hmac_key').on(
      t.tenantId,
      t.patientId,
      t.phoneHmac,
    ),
    foreignKey({
      name: 'chart_link_attempt_patient_fk',
      columns: [t.tenantId, t.patientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    check(
      'chart_link_attempt_check',
      sql`${t.phoneHmac} ~ ${sql.raw(SHA256_HEX_CHECK)} and ${t.phoneTail} ~ '^[0-9]{3}$'
        and ${t.misses} between 1 and ${sql.raw(String(LINK_TRIES))}
        and ${t.mismatch} in (${words(LINK_MISMATCHES)})`,
    ),
  ],
);

/** Of a question without items: what the patient said, beside the history's items. */
export interface HealthSaid {
  allergies?: 'none' | 'unknown';
  chronic?: 'none' | 'unknown';
  medicines?: 'none' | 'unknown';
}

export const healthSharing = pgTable(
  'health_sharing',
  {
    tenantId: tenantId(),
    personId: uuid('person_id').notNull(),
    accountId: uuid('account_id').notNull(),
    /** The chart the answers go to: that of the booking, or the linked one. */
    patientId: uuid('patient_id').notNull(),
    shared: boolean('shared').notNull(),
    said: jsonb('said').$type<HealthSaid>().notNull().default({}),
    /** The version of the answers this clinic has. */
    sentVersion: integer('sent_version'),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'health_sharing_pkey', columns: [t.tenantId, t.personId] }),
    index('health_sharing_tenant_id_account_id_idx').on(t.tenantId, t.accountId),
    index('health_sharing_tenant_id_patient_id_idx').on(t.tenantId, t.patientId),
    foreignKey({
      name: 'health_sharing_patient_fk',
      columns: [t.tenantId, t.patientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    check(
      'health_sharing_check',
      sql`jsonb_typeof(${t.said}) = 'object' and octet_length(${t.said}::text) <= 200`,
    ),
  ],
);

export const turnAlert = pgTable(
  'turn_alert',
  {
    tenantId: tenantId(),
    appointmentId: uuid('appointment_id').notNull(),
    accountId: uuid('account_id').notNull(),
    /** Turns ahead; null: none asked. */
    near: smallint('near'),
    travelMinutes: smallint('travel_minutes'),
    /** The distance the account was told of: one alert each. */
    nearTold: smallint('near_told'),
    leaveToldAt: at('leave_told_at'),
    /** The shift's end: nothing is told after it. */
    until: at('until').notNull(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({
      name: 'turn_alert_pkey',
      columns: [t.tenantId, t.appointmentId, t.accountId],
    }),
    index('turn_alert_tenant_id_until_idx').on(t.tenantId, t.until),
    foreignKey({
      name: 'turn_alert_appointment_fk',
      columns: [t.tenantId, t.appointmentId],
      foreignColumns: [appointment.tenantId, appointment.id],
    }),
    check(
      'turn_alert_check',
      sql`(${t.near} is null or ${t.near} in (${near}))
        and (${t.nearTold} is null or ${t.nearTold} in (${near}))
        and (${t.travelMinutes} is null or ${t.travelMinutes} between 1 and 240)`,
    ),
  ],
);

export const releaseOpening = pgTable(
  'release_opening',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    releaseId: uuid('release_id').notNull(),
    version: integer('version').notNull(),
    accountId: uuid('account_id').notNull(),
    openedAt: at('opened_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'release_opening_pkey', columns: [t.tenantId, t.id] }),
    unique('release_opening_tenant_id_release_id_version_account_id_key').on(
      t.tenantId,
      t.releaseId,
      t.version,
      t.accountId,
    ),
    foreignKey({
      name: 'release_opening_release_fk',
      columns: [t.tenantId, t.releaseId],
      foreignColumns: [patientRelease.tenantId, patientRelease.id],
    }),
    check('release_opening_check', sql`${t.version} >= 1`),
  ],
);

export const APP_NEWS_KINDS = [
  // Silent: a queue moved; whoever follows a turn of it looks again, and some are near now
  'turn',
  'turn_near',
  'turn_called',
  // Silent: takes «تفضّل» away once the turn passed
  'turn_over',
  // The clinic had stopped the queue, and it goes on (OD-297)
  'turn_back',
  'leave_now',
  'paper_ready',
  'access_changed',
  'chart_phone_changed',
] as const;
export type AppNewsKind = (typeof APP_NEWS_KINDS)[number];

export const appNews = pgTable(
  'app_news',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    kind: text('kind').$type<AppNewsKind>().notNull(),
    /** Set: this account alone; null: every account that may see the subject. */
    accountId: uuid('account_id'),
    appointmentId: uuid('appointment_id'),
    releaseId: uuid('release_id'),
    linkId: uuid('link_id'),
    /** The doctor's shift that moved, for `turn` (no foreign key: it may not be written yet). */
    queueId: uuid('queue_id'),
    /** Turns ahead, for `turn_near`. */
    ahead: smallint('ahead'),
    /** Not before: `paper_ready` waits for its file by coming back later. */
    dueAt: at('due_at').notNull(),
    expiresAt: at('expires_at').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'app_news_pkey', columns: [t.tenantId, t.id] }),
    index('app_news_tenant_id_due_at_idx').on(t.tenantId, t.dueAt),
    index('app_news_tenant_id_appointment_id_idx').on(t.tenantId, t.appointmentId),
    foreignKey({
      name: 'app_news_appointment_fk',
      columns: [t.tenantId, t.appointmentId],
      foreignColumns: [appointment.tenantId, appointment.id],
    }),
    foreignKey({
      name: 'app_news_release_fk',
      columns: [t.tenantId, t.releaseId],
      foreignColumns: [patientRelease.tenantId, patientRelease.id],
    }),
    foreignKey({
      name: 'app_news_link_fk',
      columns: [t.tenantId, t.linkId],
      foreignColumns: [chartLink.tenantId, chartLink.id],
    }),
    check(
      'app_news_check',
      sql`${t.kind} in (${words(APP_NEWS_KINDS)})
        and num_nonnulls(${t.appointmentId}, ${t.releaseId}, ${t.linkId}, ${t.queueId}) = 1
        and (${t.queueId} is not null) = (${t.kind} = 'turn')
        and (${t.appointmentId} is not null) = (${t.kind} in ('turn_near', 'turn_called', 'turn_over', 'turn_back', 'leave_now'))
        and (${t.releaseId} is not null) = (${t.kind} = 'paper_ready')
        and (${t.ahead} is not null) <= (${t.kind} = 'turn_near')
        and ${t.expiresAt} > ${t.createdAt}`,
    ),
  ],
);
