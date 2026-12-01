// A doctor × branch's queue settings (spec A-05 criteria 5, 29, 44; slice A-05-03). Tenant table:
// tenant_id leads every key and index, ENABLE + FORCE RLS with the tenant policy (custom
// migration), an isolation case.
// * queue_setting: the walk-in rule (every N booked, N 1–10, or by arrival) from `applies_from`,
//   and the doctor's default room. A rule saved while the doctor's shift is live gets the start
//   of their next occurrence as `applies_from` (G16), so the live occurrence keeps the rule it
//   started with; the room is written to every row at once (G17). Rows are never deleted: the
//   newest `applies_from` at an occurrence's start is its rule. No name, phone or note.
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
import { createdAt } from './columns.ts';
import { tenant } from './platform.ts';
import { WALK_IN_RULES } from './queue.ts';
import { room } from './scheduling.ts';
import { branch, membership } from './tenancy.ts';

const keys = (values: readonly string[]) => values.map((v) => `'${v}'`).join(', ');

export const queueSetting = pgTable(
  'queue_setting',
  {
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenant.id),
    id: uuid('id').notNull().defaultRandom(),
    memberId: uuid('member_id').notNull(),
    branchId: uuid('branch_id').notNull(),
    walkInRule: text('walk_in_rule').$type<(typeof WALK_IN_RULES)[number]>().notNull(),
    walkInN: integer('walk_in_n').notNull(),
    /** The rule orders the doctor's occurrences that start at or after this instant. */
    appliesFrom: timestamp('applies_from', { withTimezone: true }).notNull(),
    defaultRoomId: uuid('default_room_id'),
    /** The user who saved it (audit actor; no foreign key). */
    setBy: uuid('set_by').notNull(),
    setAt: timestamp('set_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'queue_setting_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('queue_setting_member_branch_applies_from_key').on(
      t.tenantId,
      t.memberId,
      t.branchId,
      t.appliesFrom,
    ),
    index('queue_setting_tenant_id_branch_id_idx').on(t.tenantId, t.branchId),
    foreignKey({
      name: 'queue_setting_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'queue_setting_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    foreignKey({
      name: 'queue_setting_room_fk',
      columns: [t.tenantId, t.defaultRoomId],
      foreignColumns: [room.tenantId, room.id],
    }),
    check(
      'queue_setting_walk_in_check',
      sql`${t.walkInRule} in (${sql.raw(keys(WALK_IN_RULES))}) and ${t.walkInN} between 1 and 10`,
    ),
  ],
);
