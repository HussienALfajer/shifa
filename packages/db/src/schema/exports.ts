// A-12-04 (spec A-12 criteria 31–42, 59; ADR-0062): the clinic's full exports. Tenant tables, ENABLE +
// FORCE RLS, an isolation case each.
// * clinic_export: who asked for the clinic's data, with what in it, and what became of it; never
//   deleted (the owners' list). The process that makes one renews `lease_until`; one that waits or
//   runs with its lease over has lost its process, and with it the password: it has stopped. Neither
//   password is ever stored. `purge_owed`: parts of it may still be in the storage.
// * clinic_export_part: a part of the archive, stored as `chunks` sealed objects (ADR-0054) under its
//   own data key; the key goes when the bytes go, the line stays.
import { sql } from 'drizzle-orm';
import {
  boolean,
  bytea,
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { SHA256_HEX_CHECK } from './columns.ts';
import { tenant } from './platform.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));
const at = (name: string) => timestamp(name, { withTimezone: true });
const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);

export const CLINIC_EXPORT_STATES = [
  'waiting',
  'running',
  'stopped',
  'ready',
  'failed',
  'deleted',
  'expired',
] as const;
export type ClinicExportState = (typeof CLINIC_EXPORT_STATES)[number];
export const CLINIC_EXPORT_STEPS = ['tables', 'books', 'files', 'seal'] as const;
export type ClinicExportStep = (typeof CLINIC_EXPORT_STEPS)[number];

export const clinicExport = pgTable(
  'clinic_export',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    commandId: uuid('command_id').notNull(),
    /** The owner who asked, as a user id: nobody else downloads it (no foreign key). */
    startedBy: uuid('started_by').notNull(),
    startedAt: at('started_at').notNull(),
    withFiles: boolean('with_files').notNull(),
    /** Whether clinical content is in it: what the starter might see when they asked. */
    clinical: boolean('clinical').notNull(),
    state: text('state').$type<ClinicExportState>().notNull(),
    /** The making of it now; another one after a restart. */
    runId: uuid('run_id').notNull(),
    /** Its place in the platform's line. */
    queuedAt: at('queued_at').notNull(),
    leaseUntil: at('lease_until'),
    step: text('step').$type<ClinicExportStep>(),
    progressPct: integer('progress_pct').notNull().default(0),
    /** Of the step: tables or files done, and how many there are. */
    done: integer('done').notNull().default(0),
    total: integer('total').notNull().default(0),
    readyAt: at('ready_at'),
    expiresAt: at('expires_at'),
    endedAt: at('ended_at'),
    /** Who deleted it; null: its time was over, or it failed. */
    endedBy: uuid('ended_by'),
    purgeOwed: boolean('purge_owed').notNull().default(false),
    /** The other owners who put the notice of it away (user ids). */
    dismissedBy: uuid('dismissed_by').array().notNull().default(sql`'{}'::uuid[]`),
  },
  (t) => [
    primaryKey({ name: 'clinic_export_pkey', columns: [t.tenantId, t.id] }),
    unique('clinic_export_tenant_id_command_id_key').on(t.tenantId, t.commandId),
    index('clinic_export_tenant_id_started_at_idx').on(t.tenantId, t.startedAt),
    /** One at a time in a clinic. */
    uniqueIndex('clinic_export_tenant_id_live_key')
      .on(t.tenantId)
      .where(sql`${t.state} in ('waiting', 'running')`),
    check(
      'clinic_export_codes_check',
      sql`${t.state} in (${words(CLINIC_EXPORT_STATES)}) and ${t.step} in (${words(CLINIC_EXPORT_STEPS)}) and ${t.progressPct} between 0 and 100 and ${t.done} >= 0 and ${t.total} >= 0`,
    ),
    check(
      'clinic_export_state_check',
      sql`(${t.state} in ('waiting', 'running')) = (${t.leaseUntil} is not null) and (${t.readyAt} is null) = (${t.expiresAt} is null) and (${t.state} not in ('ready', 'expired') or ${t.readyAt} is not null) and (${t.state} in ('deleted', 'expired', 'failed')) = (${t.endedAt} is not null)`,
    ),
  ],
);

export const clinicExportPart = pgTable(
  'clinic_export_part',
  {
    tenantId: tenantId(),
    /** Also the id its bytes are sealed for; the API makes it. */
    id: uuid('id').notNull(),
    exportId: uuid('export_id').notNull(),
    n: integer('n').notNull(),
    /** Both set once it is whole. */
    bytes: integer('bytes'),
    sha256: text('sha256'),
    keyId: text('key_id').notNull(),
    /** Null once its bytes are deleted. */
    wrappedKey: bytea('wrapped_key'),
    createdAt: at('created_at').notNull(),
    downloadedAt: at('downloaded_at'),
  },
  (t) => [
    primaryKey({ name: 'clinic_export_part_pkey', columns: [t.tenantId, t.id] }),
    unique('clinic_export_part_tenant_id_export_id_n_key').on(t.tenantId, t.exportId, t.n),
    foreignKey({
      name: 'clinic_export_part_export_fk',
      columns: [t.tenantId, t.exportId],
      foreignColumns: [clinicExport.tenantId, clinicExport.id],
    }),
    check(
      'clinic_export_part_check',
      sql`${t.n} between 1 and 999 and (${t.bytes} is null) = (${t.sha256} is null) and ${t.bytes} between 1 and 200000000 and ${t.sha256} ~ ${sql.raw(SHA256_HEX_CHECK)} and ${t.keyId} ~ '^[a-z0-9][a-z0-9-]{0,31}$' and octet_length(${t.wrappedKey}) = 60`,
    ),
  ],
);
