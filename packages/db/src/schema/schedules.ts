// Working hours (spec A-04 criteria 4, 5, 26, 27; slice A-04-03; OD-151, OD-153): a doctor
// member's schedule per branch (the slot step and the overbooking cap), its weeks by effective
// date (a usual week, or a temporary one with an end date) and each week's shifts. Tenant tables:
// tenant_id leads every key and index, ENABLE + FORCE RLS with the tenant policy (custom
// migration), an isolation case each. A schedule is archived when its doctor leaves the branch or
// is deactivated, never deleted; a later save starts a new one. Weeks and their shifts are
// replaced by delete and add (a week is never updated). Shift times are minutes after midnight of
// the branch's wall clock, ending no later than 1440 (24:00); the shifts of one week never
// overlap on a weekday (an exclusion constraint in the custom migration). The derived day plan
// (exceptions applied) is computed, never stored.
import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, updatedAt } from './columns.ts';
import { tenant } from './platform.ts';
import { branch, membership } from './tenancy.ts';

export const SHIFT_MODES = ['slot', 'queue'] as const;

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);

export const schedule = pgTable(
  'schedule',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: tenantId(),
    /** The doctor member. */
    memberId: uuid('member_id').notNull(),
    branchId: uuid('branch_id').notNull(),
    stepMinutes: integer('step_minutes').notNull().default(15),
    /** Overbookings per shift occurrence (criterion 26), 0 = none. */
    overbookLimit: integer('overbook_limit').notNull().default(2),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    /** User ids of who added and who last saved (audit actors; no foreign key). */
    createdBy: uuid('created_by').notNull(),
    updatedBy: uuid('updated_by').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique('schedule_tenant_id_id_key').on(t.tenantId, t.id),
    foreignKey({
      name: 'schedule_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'schedule_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    uniqueIndex('schedule_tenant_id_member_id_branch_id_active_key')
      .on(t.tenantId, t.memberId, t.branchId)
      .where(sql`${t.archivedAt} is null`),
    index('schedule_tenant_id_branch_id_idx').on(t.tenantId, t.branchId),
    check('schedule_step_minutes_check', sql`${t.stepMinutes} in (5, 10, 15, 20, 30)`),
    check('schedule_overbook_limit_check', sql`${t.overbookLimit} between 0 and 10`),
    check('schedule_updated_at_check', sql`${t.updatedAt} >= ${t.createdAt}`),
  ],
);

/** A week of a schedule: from `effective_from`; with `effective_until` a temporary week. */
export const scheduleWeek = pgTable(
  'schedule_week',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: tenantId(),
    scheduleId: uuid('schedule_id').notNull(),
    effectiveFrom: date('effective_from', { mode: 'string' }).notNull(),
    effectiveUntil: date('effective_until', { mode: 'string' }),
    createdBy: uuid('created_by').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique('schedule_week_tenant_id_id_key').on(t.tenantId, t.id),
    foreignKey({
      name: 'schedule_week_schedule_fk',
      columns: [t.tenantId, t.scheduleId],
      foreignColumns: [schedule.tenantId, schedule.id],
    }),
    uniqueIndex('schedule_week_tenant_id_schedule_id_effective_from_usual_key')
      .on(t.tenantId, t.scheduleId, t.effectiveFrom)
      .where(sql`${t.effectiveUntil} is null`),
    check(
      'schedule_week_effective_until_check',
      sql`${t.effectiveUntil} is null or ${t.effectiveUntil} >= ${t.effectiveFrom}`,
    ),
  ],
);

export const EXCEPTION_KINDS = ['leave', 'extra', 'closure'] as const;
export const LEAVE_REASONS = ['travel', 'sick', 'personal', 'conference', 'other'] as const;
export const CLOSURE_REASONS = ['holiday', 'power', 'maintenance', 'other'] as const;

const keys = (values: readonly string[]) => values.map((v) => `'${v}'`).join(', ');

/**
 * Leave of a doctor (whole days, or a time range of one day; every branch), an extra shift of a
 * doctor in a branch (one date, times, slot or queue), a closure of a branch (whole days, all its
 * doctors). Removed softly (`removed_at`): the audit and A-04-05's «مواعيد تحتاج نقلاً» keep the
 * history. `reason_text` is the closure's «أخرى» text, for the team only.
 */
export const scheduleException = pgTable(
  'schedule_exception',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: tenantId(),
    kind: text('kind').$type<(typeof EXCEPTION_KINDS)[number]>().notNull(),
    /** The doctor member (leave, extra); null for a closure. */
    memberId: uuid('member_id'),
    /** The branch (extra, closure); null for leave, which holds in every branch. */
    branchId: uuid('branch_id'),
    dateFrom: date('date_from', { mode: 'string' }).notNull(),
    dateTo: date('date_to', { mode: 'string' }).notNull(),
    /** Minutes of the branch's wall clock; null: whole days. */
    startMinute: integer('start_minute'),
    endMinute: integer('end_minute'),
    mode: text('mode').$type<(typeof SHIFT_MODES)[number]>(),
    stepMinutes: integer('step_minutes'),
    capacity: integer('capacity'),
    reasonKey: text('reason_key'),
    reasonText: text('reason_text'),
    createdBy: uuid('created_by').notNull(),
    updatedBy: uuid('updated_by').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    removedAt: timestamp('removed_at', { withTimezone: true }),
  },
  (t) => [
    unique('schedule_exception_tenant_id_id_key').on(t.tenantId, t.id),
    foreignKey({
      name: 'schedule_exception_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'schedule_exception_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    index('schedule_exception_tenant_id_member_id_date_idx').on(t.tenantId, t.memberId, t.dateTo),
    index('schedule_exception_tenant_id_branch_id_date_idx').on(t.tenantId, t.branchId, t.dateTo),
    check('schedule_exception_kind_check', sql`${t.kind} in (${sql.raw(keys(EXCEPTION_KINDS))})`),
    check('schedule_exception_dates_check', sql`${t.dateTo} >= ${t.dateFrom}`),
    check(
      'schedule_exception_times_check',
      sql`(${t.startMinute} is null and ${t.endMinute} is null) or (${t.dateFrom} = ${t.dateTo} and ${t.startMinute} >= 0 and ${t.endMinute} <= 1440 and ${t.endMinute} > ${t.startMinute})`,
    ),
    check(
      'schedule_exception_leave_check',
      sql`${t.kind} <> 'leave' or (${t.memberId} is not null and ${t.branchId} is null and ${t.mode} is null and ${t.reasonKey} in (${sql.raw(keys(LEAVE_REASONS))}) and ${t.reasonText} is null)`,
    ),
    check(
      'schedule_exception_closure_check',
      sql`${t.kind} <> 'closure' or (${t.memberId} is null and ${t.branchId} is not null and ${t.startMinute} is null and ${t.mode} is null and ${t.reasonKey} in (${sql.raw(keys(CLOSURE_REASONS))}) and ((${t.reasonKey} = 'other') = (${t.reasonText} is not null)) and char_length(coalesce(${t.reasonText}, '')) <= 80)`,
    ),
    check(
      'schedule_exception_extra_check',
      sql`${t.kind} <> 'extra' or (${t.memberId} is not null and ${t.branchId} is not null and ${t.startMinute} is not null and ${t.reasonKey} is null and ((${t.mode} = 'slot' and ${t.capacity} is null and (${t.stepMinutes} is null or ${t.stepMinutes} in (5, 10, 15, 20, 30))) or (${t.mode} = 'queue' and ${t.stepMinutes} is null and ${t.capacity} between 1 and 300)))`,
    ),
    check('schedule_exception_updated_at_check', sql`${t.updatedAt} >= ${t.createdAt}`),
  ],
);

/** A shift of a week: weekday 0 Saturday … 6 Friday (OD-61), minutes of the branch's clock. */
export const scheduleShift = pgTable(
  'schedule_shift',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: tenantId(),
    weekId: uuid('week_id').notNull(),
    weekday: integer('weekday').notNull(),
    startMinute: integer('start_minute').notNull(),
    endMinute: integer('end_minute').notNull(),
    mode: text('mode').$type<(typeof SHIFT_MODES)[number]>().notNull(),
    /** Queue numbers per occurrence (queue shifts only). */
    capacity: integer('capacity'),
    createdAt: createdAt(),
  },
  (t) => [
    foreignKey({
      name: 'schedule_shift_week_fk',
      columns: [t.tenantId, t.weekId],
      foreignColumns: [scheduleWeek.tenantId, scheduleWeek.id],
    }),
    index('schedule_shift_tenant_id_week_id_idx').on(t.tenantId, t.weekId),
    check('schedule_shift_weekday_check', sql`${t.weekday} between 0 and 6`),
    check(
      'schedule_shift_minutes_check',
      sql`${t.startMinute} >= 0 and ${t.endMinute} <= 1440 and ${t.endMinute} > ${t.startMinute}`,
    ),
    check('schedule_shift_mode_check', sql`${t.mode} in ('slot', 'queue')`),
    check(
      'schedule_shift_capacity_check',
      sql`(${t.mode} = 'slot' and ${t.capacity} is null) or (${t.mode} = 'queue' and ${t.capacity} between 1 and 300)`,
    ),
  ],
);
