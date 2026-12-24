// A-12-03 (spec A-12 criteria 27–30, 42): the reports a member asked for as Excel or PDF. Tenant
// table, ENABLE + FORCE RLS, an isolation case.
// * report_file: what was asked (`filters`, as the server used them; `maker`, whose rights it is made
//   by: ids and role keys only), and the file once it is made. The API makes it in the background,
//   stores it encrypted, deletes it when `expires_at` has passed (`expired`) and its row a day later.
// No name, no amount and no word of a report here.
import { sql } from 'drizzle-orm';
import {
  check,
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
import { storedFile } from './files.ts';
import { tenant } from './platform.ts';

const at = (name: string) => timestamp(name, { withTimezone: true });

export type ReportFileStateName = 'preparing' | 'ready' | 'failed' | 'expired';

export const reportFile = pgTable(
  'report_file',
  {
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenant.id),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    reportKey: text('report_key').notNull(),
    format: text('format').$type<'xlsx' | 'pdf'>().notNull(),
    filters: jsonb('filters').$type<Record<string, unknown>>().notNull(),
    maker: jsonb('maker').$type<Record<string, unknown>>().notNull(),
    state: text('state').$type<ReportFileStateName>().notNull().default('preparing'),
    rows: integer('rows').notNull(),
    bytes: integer('bytes'),
    fileId: uuid('file_id'),
    commandId: uuid('command_id').notNull(),
    attempts: integer('attempts').notNull().default(0),
    /** When it may be tried (again): in the future while a process is making it. */
    nextAttemptAt: at('next_attempt_at').notNull(),
    /** Null until it is ready. */
    expiresAt: at('expires_at'),
    /** The member who asked, as a user id: nobody else reaches the file (no foreign key). */
    createdBy: uuid('created_by').notNull(),
    createdAt: at('created_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'report_file_pkey', columns: [t.tenantId, t.id] }),
    unique('report_file_tenant_id_command_id_key').on(t.tenantId, t.commandId),
    index('report_file_tenant_id_created_by_created_at_idx').on(
      t.tenantId,
      t.createdBy,
      t.createdAt,
    ),
    index('report_file_tenant_id_next_attempt_at_idx')
      .on(t.tenantId, t.nextAttemptAt)
      .where(sql`${t.state} = 'preparing'`),
    foreignKey({
      name: 'report_file_file_fk',
      columns: [t.tenantId, t.fileId],
      foreignColumns: [storedFile.tenantId, storedFile.id],
    }),
    check(
      'report_file_codes_check',
      sql`${t.format} in ('xlsx', 'pdf') and ${t.state} in ('preparing', 'ready', 'failed', 'expired') and ${t.reportKey} ~ '^[a-z_]{1,40}$' and ${t.rows} >= 0 and ${t.attempts} >= 0`,
    ),
    check(
      'report_file_state_check',
      sql`(${t.state} = 'ready') = (${t.fileId} is not null) and (${t.state} in ('ready', 'expired')) = (${t.expiresAt} is not null) and (${t.expiresAt} is null) = (${t.bytes} is null)`,
    ),
  ],
);
