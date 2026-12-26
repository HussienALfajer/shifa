// The queue and reception day (spec A-05; slice A-05-02). Tenant tables: tenant_id leads every key
// and index, ENABLE + FORCE RLS with the tenant policy (custom migration), an isolation case each.
// * queue_occurrence: one doctor × branch × shift occurrence of a day once something was written in
//   it; its id is the card's `queueId` (derived from the occurrence, so a read needs no row) and
//   `version` moves with every write to the occurrence (409 `stale`, realtime signals).
// * queue_entry: one appointment's place in its occurrence once it arrived or was marked a no-show:
//   the ticket number (from the occurrence's counter at a slot arrival, the queue number of a queue
//   booking), arrival, the no-show and who made it, and the columns later slices fill (manual
//   position, emergency, call). No name, phone or note: the appointment and the chart hold those.
// * queue_command: each queue write's `commandId` (criterion 23), so a repeat answers the state
//   instead of acting twice; codes and ids only.
import { sql } from 'drizzle-orm';
import {
  check,
  date,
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
import { appointment, memberDevice } from './appointments.ts';
import { createdAt, updatedAt } from './columns.ts';
import { tenant } from './platform.ts';
import { branch, membership } from './tenancy.ts';

/** Who made a no-show (criterion 4). */
export const NO_SHOW_BY = ['manual', 'system'] as const;
/** «طارئ» reason keys (criterion 8; written by A-05-03). */
export const EMERGENCY_REASONS = ['pain', 'trauma', 'bleeding', 'other'] as const;
/** The queue writes kept for replay (A-05-03: «طارئ», a move by hand, a walk-in). */
export const QUEUE_COMMAND_KINDS = [
  'arrive',
  'no_show',
  'emergency',
  'move',
  'walk_in',
  // A-05-04: «التالي», a recall, a patient called by hand, an undo of «التالي», back to waiting,
  // a done visit reopened, the delay set or cleared, the room for the day
  'next',
  'recall',
  'call',
  'undo',
  'back_to_waiting',
  'reopen',
  'delay',
  'room',
  // A-11b-04: reception takes back an arrival the patient recorded
  'undo_arrival',
] as const;
/** A-11b-04 (criteria 18, 73): who recorded the arrival. */
export const ARRIVED_BY = ['staff', 'patient'] as const;
/** A doctor × branch's walk-in rule (criterion 5; A-05-03). */
export const WALK_IN_RULES = ['every_n', 'arrival'] as const;
/** The anchor of a place at the top of the waiting (`manual_after`, `placed_after`). */
export const NIL_ANCHOR = '00000000-0000-0000-0000-000000000000';

const keys = (values: readonly string[]) => values.map((v) => `'${v}'`).join(', ');
const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const at = (name: string) => timestamp(name, { withTimezone: true });

export const queueOccurrence = pgTable(
  'queue_occurrence',
  {
    tenantId: tenantId(),
    /** The card's `queueId`: derived from the clinic and the occurrence (UUID v5). */
    id: uuid('id').notNull(),
    memberId: uuid('member_id').notNull(),
    branchId: uuid('branch_id').notNull(),
    queueDate: date('queue_date', { mode: 'string' }).notNull(),
    shiftStart: integer('shift_start').notNull(),
    /** The widest hours the occurrence had at a write in it: each write may widen them, none narrows. */
    startsAt: at('starts_at').notNull(),
    endsAt: at('ends_at').notNull(),
    version: integer('version').notNull().default(0),
    /** A-05-03: the walk-in rule in force at its start, frozen at its first write (null before). */
    walkInRule: text('walk_in_rule').$type<(typeof WALK_IN_RULES)[number]>(),
    walkInN: integer('walk_in_n'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'queue_occurrence_pkey', columns: [t.tenantId, t.id] }),
    check(
      'queue_occurrence_walk_in_check',
      sql`(${t.walkInRule} is null) = (${t.walkInN} is null)
        and (${t.walkInRule} is null or ${t.walkInRule} in (${sql.raw(keys(WALK_IN_RULES))}))
        and (${t.walkInN} is null or ${t.walkInN} between 1 and 10)`,
    ),
    uniqueIndex('queue_occurrence_occurrence_key').on(
      t.tenantId,
      t.memberId,
      t.branchId,
      t.queueDate,
      t.shiftStart,
    ),
    index('queue_occurrence_tenant_id_branch_id_queue_date_idx').on(
      t.tenantId,
      t.branchId,
      t.queueDate,
    ),
    foreignKey({
      name: 'queue_occurrence_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'queue_occurrence_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    check('queue_occurrence_shift_start_check', sql`${t.shiftStart} between 0 and 1439`),
    check('queue_occurrence_version_check', sql`${t.version} >= 0`),
    check('queue_occurrence_ends_at_check', sql`${t.endsAt} > ${t.startsAt}`),
  ],
);

export const queueEntry = pgTable(
  'queue_entry',
  {
    tenantId: tenantId(),
    appointmentId: uuid('appointment_id').notNull(),
    /** The occurrence (`queue_occurrence.id`). */
    queueId: uuid('queue_id').notNull(),
    ticketNumber: integer('ticket_number'),
    arrivedAt: at('arrived_at'),
    /** A-11b-04: null for arrivals of before it, which the staff recorded. */
    arrivedBy: text('arrived_by').$type<(typeof ARRIVED_BY)[number]>(),
    /** Reception did not find who recorded the arrival: only reception records it again. */
    arrivalUndoneAt: at('arrival_undone_at'),
    /** A-05-03: a manual place, kept until the patient leaves waiting. */
    manualPosition: integer('manual_position'),
    emergencyReason: text('emergency_reason').$type<(typeof EMERGENCY_REASONS)[number]>(),
    /** A-05-03: when «طارئ» was set (emergencies first, by this time). */
    emergencyAt: at('emergency_at'),
    /**
     * A-05-03: a place by hand: the entry it follows (`NIL_ANCHOR` for the top) and when it was
     * set; kept until the entry leaves waiting (criterion 8).
     */
    manualAfter: uuid('manual_after'),
    manualAt: at('manual_at'),
    /**
     * A-05-03: the place fixed at arrival: a walk-in's by the rule (OD-175), or a queue number
     * that passed while absent, after the next waiting patient (OD-172).
     */
    placedAfter: uuid('placed_after'),
    /**
     * A-05-04: the last call into the room, the start of the visit in the room (the call, or a
     * reopen), the end of the visit (done; the doctor's pace is the average of `done_at -
     * in_room_since`, criterion 11) and the recalls since the call (I6).
     */
    calledAt: at('called_at'),
    inRoomSince: at('in_room_since'),
    doneAt: at('done_at'),
    recallCount: integer('recall_count').notNull().default(0),
    noShowBy: text('no_show_by').$type<(typeof NO_SHOW_BY)[number]>(),
    noShowAt: at('no_show_at'),
    /** The device of the last move (null: none registered, or the system). */
    deviceId: uuid('device_id'),
    /** The user of the last move; null for the system. */
    updatedBy: uuid('updated_by'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'queue_entry_pkey', columns: [t.tenantId, t.appointmentId] }),
    foreignKey({
      name: 'queue_entry_appointment_fk',
      columns: [t.tenantId, t.appointmentId],
      foreignColumns: [appointment.tenantId, appointment.id],
    }),
    foreignKey({
      name: 'queue_entry_occurrence_fk',
      columns: [t.tenantId, t.queueId],
      foreignColumns: [queueOccurrence.tenantId, queueOccurrence.id],
    }),
    foreignKey({
      name: 'queue_entry_device_fk',
      columns: [t.tenantId, t.deviceId],
      foreignColumns: [memberDevice.tenantId, memberDevice.id],
    }),
    uniqueIndex('queue_entry_ticket_key')
      .on(t.tenantId, t.queueId, t.ticketNumber)
      .where(sql`${t.ticketNumber} is not null`),
    index('queue_entry_tenant_id_queue_id_idx').on(t.tenantId, t.queueId),
    check(
      'queue_entry_arrived_by_check',
      sql`${t.arrivedBy} is null or ${t.arrivedBy} in (${sql.raw(keys(ARRIVED_BY))})`,
    ),
    check(
      'queue_entry_ticket_number_check',
      sql`${t.ticketNumber} is null or ${t.ticketNumber} >= 1`,
    ),
    check(
      'queue_entry_no_show_check',
      sql`(${t.noShowBy} is null) = (${t.noShowAt} is null)
        and (${t.noShowBy} is null or ${t.noShowBy} in (${sql.raw(keys(NO_SHOW_BY))}))`,
    ),
    check(
      'queue_entry_emergency_reason_check',
      sql`${t.emergencyReason} is null
        or ${t.emergencyReason} in (${sql.raw(keys(EMERGENCY_REASONS))})`,
    ),
    check(
      'queue_entry_emergency_at_check',
      sql`(${t.emergencyReason} is null) = (${t.emergencyAt} is null)`,
    ),
    check('queue_entry_manual_check', sql`(${t.manualAfter} is null) = (${t.manualAt} is null)`),
    check('queue_entry_recall_count_check', sql`${t.recallCount} >= 0`),
  ],
);

export const queueCommand = pgTable(
  'queue_command',
  {
    tenantId: tenantId(),
    /** The client's `commandId`. */
    id: uuid('id').notNull(),
    kind: text('kind').$type<(typeof QUEUE_COMMAND_KINDS)[number]>().notNull(),
    /** The appointment the command acted on. */
    targetId: uuid('target_id').notNull(),
    userId: uuid('user_id').notNull(),
    deviceId: uuid('device_id'),
    deviceTime: at('device_time').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'queue_command_pkey', columns: [t.tenantId, t.id] }),
    foreignKey({
      name: 'queue_command_device_fk',
      columns: [t.tenantId, t.deviceId],
      foreignColumns: [memberDevice.tenantId, memberDevice.id],
    }),
    index('queue_command_tenant_id_created_at_idx').on(t.tenantId, t.createdAt),
    check('queue_command_kind_check', sql`${t.kind} in (${sql.raw(keys(QUEUE_COMMAND_KINDS))})`),
  ],
);
