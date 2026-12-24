// A clinic's public page and its online rules (spec A-11a criteria 7 to 15, 42 to 50, 55, 61; slice
// A-11a-02). Tenant tables: ENABLE + FORCE RLS, an isolation case each.
// * public_page: published or stopped. Its address is in public_address, what strangers read in
//   published_clinic (public-directory.ts).
// * doctor_listing: a doctor in this clinic: agreed to be shown, the price shown, what the owner
//   hides, and the number of their address on the page, which never changes.
// * online_rule: what a schedule (a doctor in a branch) offers online; no row: off.
// * public_visit_daily: a count per day and nothing of a visitor.
// * branch_place_check: a branch's place as patients read it, waiting for the platform's look; the
//   super admin reads and answers it across clinics, so it holds its own copy of public fields.
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { service } from './billing-services.ts';
import { createdAt, updatedAt } from './columns.ts';
import { city } from './places.ts';
import { tenant } from './platform.ts';
import { schedule } from './schedules.ts';
import { branch, membership } from './tenancy.ts';

const at = (name: string) => timestamp(name, { withTimezone: true });
const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

export const PUBLIC_PAGE_STATES = ['never', 'published', 'stopped'] as const;
export type PublicPageStateName = (typeof PUBLIC_PAGE_STATES)[number];
export const PLACE_CHECK_STATES = ['waiting', 'checked', 'returned'] as const;
export type PlaceCheckStateName = (typeof PLACE_CHECK_STATES)[number];
export interface StoredPlace {
  address: string | null;
  landmark: string | null;
  pin: { lat: number; lng: number } | null;
}

export const publicPage = pgTable(
  'public_page',
  {
    tenantId: tenantId().primaryKey(),
    state: text('state').$type<PublicPageStateName>().notNull().default('never'),
    /** The first publishing: the figures count from it. */
    firstPublishedAt: at('first_published_at'),
    publishedAt: at('published_at'),
    version: integer('version').notNull().default(1),
    lastCommandId: uuid('last_command_id'),
    updatedBy: uuid('updated_by').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check(
      'public_page_check',
      sql`${t.state} in (${words(PUBLIC_PAGE_STATES)}) and (${t.state} = 'never') = (${t.firstPublishedAt} is null) and (${t.firstPublishedAt} is null) = (${t.publishedAt} is null) and ${t.version} >= 1`,
    ),
  ],
);

export const doctorListing = pgTable(
  'doctor_listing',
  {
    tenantId: tenantId(),
    memberId: uuid('member_id').notNull(),
    /** `dr-<number>` in the page's addresses. */
    number: integer('number').notNull(),
    agreed: boolean('agreed').notNull().default(false),
    agreedAt: at('agreed_at'),
    feeServiceId: uuid('fee_service_id'),
    hidePhoto: boolean('hide_photo').notNull().default(false),
    hideText: boolean('hide_text').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'doctor_listing_pkey', columns: [t.tenantId, t.memberId] }),
    unique('doctor_listing_tenant_id_number_key').on(t.tenantId, t.number),
    foreignKey({
      name: 'doctor_listing_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'doctor_listing_fee_service_fk',
      columns: [t.tenantId, t.feeServiceId],
      foreignColumns: [service.tenantId, service.id],
    }),
    check(
      'doctor_listing_check',
      sql`${t.number} >= 1 and (not ${t.agreed} or ${t.agreedAt} is not null)`,
    ),
  ],
);

export const onlineRule = pgTable(
  'online_rule',
  {
    tenantId: tenantId(),
    scheduleId: uuid('schedule_id').notNull(),
    enabled: boolean('enabled').notNull(),
    /** Appointment types of the clinic; one archived since is left out when it is read. */
    typeIds: uuid('type_ids').array().notNull(),
    daysAhead: integer('days_ahead').notNull(),
    noticeHours: integer('notice_hours').notNull(),
    maxPerShift: integer('max_per_shift'),
    deadlineHours: integer('deadline_hours').notNull(),
    approval: boolean('approval').notNull(),
    version: integer('version').notNull().default(1),
    lastCommandId: uuid('last_command_id'),
    updatedBy: uuid('updated_by').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'online_rule_pkey', columns: [t.tenantId, t.scheduleId] }),
    foreignKey({
      name: 'online_rule_schedule_fk',
      columns: [t.tenantId, t.scheduleId],
      foreignColumns: [schedule.tenantId, schedule.id],
    }),
    check(
      'online_rule_check',
      sql`${t.daysAhead} between 1 and 60 and ${t.noticeHours} between 0 and 48 and (${t.maxPerShift} is null or ${t.maxPerShift} between 1 and 200) and ${t.deadlineHours} between 0 and 72 and cardinality(${t.typeIds}) <= 50 and (not ${t.enabled} or cardinality(${t.typeIds}) >= 1) and ${t.version} >= 1`,
    ),
  ],
);

export const publicVisitDaily = pgTable(
  'public_visit_daily',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: tenantId(),
    day: date('day', { mode: 'string' }).notNull(),
    visits: integer('visits').notNull(),
  },
  (t) => [
    unique('public_visit_daily_tenant_id_day_key').on(t.tenantId, t.day),
    check('public_visit_daily_check', sql`${t.visits} >= 1`),
  ],
);

export const branchPlaceCheck = pgTable(
  'branch_place_check',
  {
    tenantId: tenantId(),
    branchId: uuid('branch_id').notNull(),
    state: text('state').$type<PlaceCheckStateName>().notNull().default('waiting'),
    /** The platform's words to the owner, with `returned` (gap 21). */
    note: text('note'),
    branchName: text('branch_name').notNull(),
    cityId: uuid('city_id').references(() => city.id),
    place: jsonb('place').$type<StoredPlace>().notNull(),
    /** What was found right last; null before the first look. */
    checkedPlace: jsonb('checked_place').$type<StoredPlace>(),
    changedAt: at('changed_at').notNull(),
    changedByName: text('changed_by_name'),
    decidedAt: at('decided_at'),
    decidedBy: uuid('decided_by'),
    decidedByName: text('decided_by_name'),
    version: integer('version').notNull().default(1),
    lastCommandId: uuid('last_command_id'),
  },
  (t) => [
    primaryKey({ name: 'branch_place_check_pkey', columns: [t.tenantId, t.branchId] }),
    index('branch_place_check_tenant_id_changed_at_idx').on(t.tenantId, t.changedAt),
    foreignKey({
      name: 'branch_place_check_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    check(
      'branch_place_check_check',
      sql`${t.state} in (${words(PLACE_CHECK_STATES)}) and (${t.state} = 'returned') = (${t.note} is not null) and (${t.note} is null or char_length(btrim(${t.note})) between 1 and 300) and (${t.state} = 'waiting' or ${t.decidedAt} is not null) and ${t.version} >= 1`,
    ),
  ],
);
