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
// A-05-09 (criteria 23–25):
// * offline_command: each command a reception device uploaded and the result it was answered
//   (applied, conflict, rejected; remaps; the conflict's member, device and time as ids), so a
//   repeat answers the same result. Ids, numbers and keys only. shifa_app reads, adds and deletes
//   (after `keepDays`, on a later upload); never updates one.
// * patient_duplicate_flag: a chart registered offline and a probable duplicate A-03's rules found
//   at sync (OD-179), kept for the owner's merge list (A-03). Ids only; never updated or deleted.
// A-06-08 (offline cash):
// * the change counter also notes invoice, receipt, exchange_rate, service, service_branch_price
//   and cash_session rows, for their branch (every active branch for a clinic-wide rate or price)
//   and that branch's date at the commit.
// * billing_device_counter: a reception device's next provisional invoice and receipt numbers
//   (read into the snapshot, moved past the highest a device used at sync) and the time of its
//   last billing snapshot (a rate superseded before it is refused). Updated in place, never
//   deleted.
import { sql } from 'drizzle-orm';
import {
  bigint,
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
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { memberDevice } from './appointments.ts';
import { createdAt, updatedAt } from './columns.ts';
import { patient } from './patients.ts';
import { tenant } from './platform.ts';

/**
 * What a change names: an appointment, an occurrence's card, a chart, a doctor's day; and A-06-08's
 * invoice, receipt, the branch's rates (id: the branch), a service (id: the service) and a cash
 * session, each noted for its branch and the branch's date at the commit.
 */
export const OFFLINE_CHANGE_ENTITIES = [
  'appointment',
  'queue',
  'patient',
  'doctor_day',
  'invoice',
  'receipt',
  'rate',
  'service',
  'session',
] as const;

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

/** The command types of an upload (`OfflineCommandType` in @shifa/contracts). */
export const OFFLINE_COMMAND_TYPES = [
  'register_patient',
  'add_walk_in',
  'arrive',
  'no_show',
  'undo_no_show',
  'next',
  'recall',
  'call',
  'back_to_waiting',
  'reopen',
  'emergency',
  'move',
  'delay',
  'clear_delay',
  'room',
  'issue_invoice',
  'pay',
  'deposit',
  'refund',
] as const;
/** How a command was answered the first time (`replayed` when it met an online write first). */
export const OFFLINE_OUTCOMES = ['applied', 'replayed', 'conflict', 'rejected'] as const;

/**
 * A command's stored result: the answer without names (the conflict's member and device as ids,
 * named when answered). Ids, numbers and keys only.
 */
export interface OfflineStoredResult {
  remaps: {
    ticketNumber?: { from: number; to: number };
    fileNumber?: { from: number; to: number };
    publicToken?: { from: string; to: string };
    /** A-06-08: a provisional invoice or receipt number and the final one (`2026-000184`). */
    invoiceNumber?: { from: number; to: string };
    receiptNumber?: { from: number; to: string };
  };
  conflict: {
    code: string;
    byUserId: string | null;
    at: string | null;
    deviceId: string | null;
  } | null;
  /**
   * Minor units: `credit`, the over-payment an `overpaid_to_credit` became (base currency);
   * `owed`, what the invoices of a `credit_gone` still owe (the receipt's currency).
   */
  notice: {
    code: string;
    credit?: { currency: string; minor: string };
    owed?: { currency: string; minor: string };
  } | null;
  duplicateOf: string[];
  rejected: { code: string } | null;
  /** A chart this command made (register_patient), for a later walk-in's `patientRef`. */
  patientId?: string;
  /** The appointment this command made (add_walk_in), for the reprint after sync (A-05-16). */
  appointmentId?: string;
  /** A-06-08: the invoice and receipt a billing command wrote (a later command's reference). */
  invoiceId?: string;
  receiptId?: string;
}

const at = (name: string) => timestamp(name, { withTimezone: true });

export const offlineCommand = pgTable(
  'offline_command',
  {
    tenantId: tenantId(),
    /** The client's `commandId`. */
    id: uuid('id').notNull(),
    deviceId: uuid('device_id').notNull(),
    userId: uuid('user_id').notNull(),
    type: text('type').$type<(typeof OFFLINE_COMMAND_TYPES)[number]>().notNull(),
    outcome: text('outcome').$type<(typeof OFFLINE_OUTCOMES)[number]>().notNull(),
    result: jsonb('result').$type<OfflineStoredResult>().notNull(),
    deviceTime: at('device_time').notNull(),
    receivedAt: at('received_at').notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: 'offline_command_pkey', columns: [t.tenantId, t.id] }),
    foreignKey({
      name: 'offline_command_device_fk',
      columns: [t.tenantId, t.deviceId],
      foreignColumns: [memberDevice.tenantId, memberDevice.id],
    }),
    index('offline_command_tenant_id_received_at_idx').on(t.tenantId, t.receivedAt),
    check(
      'offline_command_type_check',
      sql`${t.type} in (${sql.raw(keys(OFFLINE_COMMAND_TYPES))})`,
    ),
    check(
      'offline_command_outcome_check',
      sql`${t.outcome} in (${sql.raw(keys(OFFLINE_OUTCOMES))})`,
    ),
  ],
);

export const patientDuplicateFlag = pgTable(
  'patient_duplicate_flag',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    /** The chart registered offline. */
    patientId: uuid('patient_id').notNull(),
    /** The chart A-03's duplicate rules found like it. */
    candidateId: uuid('candidate_id').notNull(),
    /** The offline command that registered the chart. */
    commandId: uuid('command_id').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'patient_duplicate_flag_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('patient_duplicate_flag_pair_key').on(t.tenantId, t.patientId, t.candidateId),
    index('patient_duplicate_flag_tenant_id_candidate_id_idx').on(t.tenantId, t.candidateId),
    foreignKey({
      name: 'patient_duplicate_flag_patient_fk',
      columns: [t.tenantId, t.patientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'patient_duplicate_flag_candidate_fk',
      columns: [t.tenantId, t.candidateId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    check('patient_duplicate_flag_pair_check', sql`${t.patientId} <> ${t.candidateId}`),
  ],
);

export const billingDeviceCounter = pgTable(
  'billing_device_counter',
  {
    tenantId: tenantId(),
    deviceId: uuid('device_id').notNull(),
    /** The next provisional invoice and receipt numbers this device mints. */
    nextInvoice: integer('next_invoice').notNull().default(1),
    nextReceipt: integer('next_receipt').notNull().default(1),
    /** When the device last took a snapshot with billing: the oldest rate it may still use. */
    snapshotAt: at('snapshot_at'),
    /** The rate rows that snapshot gave the device: an offline payment may still use them. */
    snapshotRateIds: uuid('snapshot_rate_ids').array().notNull().default(sql`'{}'::uuid[]`),
    /**
     * The member's session that snapshot gave the device: the only session not open any more that
     * an offline payment may still write into (as `late` rows, OD-208).
     */
    snapshotSessionId: uuid('snapshot_session_id'),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'billing_device_counter_pkey', columns: [t.tenantId, t.deviceId] }),
    foreignKey({
      name: 'billing_device_counter_device_fk',
      columns: [t.tenantId, t.deviceId],
      foreignColumns: [memberDevice.tenantId, memberDevice.id],
    }),
    check(
      'billing_device_counter_check',
      sql`${t.nextInvoice} between 1 and 1000000 and ${t.nextReceipt} between 1 and 1000000`,
    ),
  ],
);
