// Offline reception's change counter (spec A-05 criterion 21; slice A-05-08). A reception device
// pulls its branch's today as a snapshot plus the changes since a cursor; the cursor is a clinic's
// own counter, so it shows no other clinic's writes (A-01a criterion 1: no global sequence).
// * offline_counter: one row per clinic, the last number given. Deferred constraint triggers on
//   the tables of the day (appointment, queue_occurrence, queue_entry, queue_call, queue_delay,
//   queue_doctor_room, patient) take the next number at COMMIT, after every other lock of the
//   transaction: the row's lock is held until the commit is visible, so numbers follow commit
//   order and a reader never sees a number before every smaller one is visible (no change
//   committed after a later-numbered one is ever skipped). The lock is the last one taken, so it
//   adds no lock-order cycle.
// * offline_change: one row per changed row and its day: the entity and its id, the branch and
//   date it belongs to (null for a chart: charts are not of a branch or day). Ids and numbers
//   only. shifa_app adds rows (through the triggers) and deletes them after `keepHours`
//   (`offline_counter.pruned_through` then marks what an older cursor misses: 410).
import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  date,
  index,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, updatedAt } from './columns.ts';
import { tenant } from './platform.ts';

/** What a change names: an appointment, an occurrence's card, a chart, a doctor's day. */
export const OFFLINE_CHANGE_ENTITIES = ['appointment', 'queue', 'patient', 'doctor_day'] as const;

const keys = (values: readonly string[]) => values.map((v) => `'${v}'`).join(', ');
const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);

export const offlineCounter = pgTable(
  'offline_counter',
  {
    tenantId: tenantId(),
    value: bigint('value', { mode: 'number' }).notNull().default(0),
    /** The highest number whose change rows were deleted (a cursor below it answers 410). */
    prunedThrough: bigint('pruned_through', { mode: 'number' }).notNull().default(0),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'offline_counter_pkey', columns: [t.tenantId] }),
    check('offline_counter_value_check', sql`${t.value} >= 0`),
    check(
      'offline_counter_pruned_check',
      sql`${t.prunedThrough} >= 0 and ${t.prunedThrough} <= ${t.value}`,
    ),
  ],
);

export const offlineChange = pgTable(
  'offline_change',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    /** The clinic's counter at the change's commit. */
    seq: bigint('seq', { mode: 'number' }).notNull(),
    entity: text('entity').$type<(typeof OFFLINE_CHANGE_ENTITIES)[number]>().notNull(),
    entityId: uuid('entity_id').notNull(),
    /** The branch and its local date the row belongs to; null for a chart. */
    branchId: uuid('branch_id'),
    changeDate: date('change_date', { mode: 'string' }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'offline_change_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('offline_change_seq_key').on(t.tenantId, t.seq),
    index('offline_change_tenant_id_branch_id_change_date_seq_idx').on(
      t.tenantId,
      t.branchId,
      t.changeDate,
      t.seq,
    ),
    index('offline_change_tenant_id_created_at_idx').on(t.tenantId, t.createdAt),
    check(
      'offline_change_entity_check',
      sql`${t.entity} in (${sql.raw(keys(OFFLINE_CHANGE_ENTITIES))})`,
    ),
    check(
      'offline_change_place_check',
      sql`(${t.branchId} is null) = (${t.changeDate} is null)
        and (${t.entity} = 'patient') = (${t.branchId} is null)`,
    ),
    check('offline_change_seq_check', sql`${t.seq} >= 1`),
  ],
);
