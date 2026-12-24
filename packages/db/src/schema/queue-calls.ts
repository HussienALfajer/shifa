// Calls, delays and the doctor's room of the day (spec A-05 criteria 9–12, 30; slice A-05-04).
// Tenant tables: tenant_id leads every key and index, ENABLE + FORCE RLS with the tenant policy
// (custom migration), an isolation case each. No name, phone or note: numbers, ids and keys.
// * queue_call: each call into the room and each recall (criterion 9), its id the command's id; a
//   «التالي» names the entry it finished (`done_appointment_id`) and the occurrence's version
//   after it (`version_after`), so it can be undone within 8 s while nothing changed (I8):
//   `undone_at` is then set; never deleted.
// * queue_delay: each delay recorded for an occurrence (minutes or «بدأ», a reason key) and each
//   clear; the newest row is the delay now. Append-only.
// * queue_doctor_room: a doctor's room for a day in a branch, set on the board (G3); null clears
//   it back to the default room (A-05-03's `queue_setting.default_room_id`).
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
import { createdAt } from './columns.ts';
import { tenant } from './platform.ts';
import { queueOccurrence } from './queue.ts';
import { room } from './scheduling.ts';
import { branch, membership } from './tenancy.ts';

/** A call into the room, or the bell again for the patient there. */
export const QUEUE_CALL_KINDS = ['call', 'recall'] as const;
/**
 * What the call owed the hall when it was made (A-10-03): `due` a screen ought to say it; `none`
 * nothing ought to (voice off, muted, quiet time); `late` it came from a device that was offline,
 * over a minute after it was made, so no screen says it.
 */
export const QUEUE_CALL_VOICE = ['due', 'none', 'late'] as const;
/** A delay in minutes, «بدأ» (the doctor started), or the delay cleared. */
export const QUEUE_DELAY_KINDS = ['minutes', 'started', 'cleared'] as const;
/** «تأخير» reason keys (spec gap 1). */
export const QUEUE_DELAY_REASONS = [
  'late_start',
  'emergency_case',
  'long_procedure',
  'other',
] as const;

const keys = (values: readonly string[]) => values.map((v) => `'${v}'`).join(', ');
const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const at = (name: string) => timestamp(name, { withTimezone: true });

export const queueCall = pgTable(
  'queue_call',
  {
    tenantId: tenantId(),
    /** The command's id (`commandId` of «التالي», a call or a recall). */
    id: uuid('id').notNull(),
    queueId: uuid('queue_id').notNull(),
    appointmentId: uuid('appointment_id').notNull(),
    ticketNumber: integer('ticket_number').notNull(),
    /** The room called to (null: none; the screen shows the doctor). */
    roomId: uuid('room_id'),
    kind: text('kind').$type<(typeof QUEUE_CALL_KINDS)[number]>().notNull(),
    at: at('at').notNull(),
    /** The user who called. */
    calledBy: uuid('called_by').notNull(),
    deviceId: uuid('device_id'),
    /** «التالي»: the entry it moved from the room to done. */
    doneAppointmentId: uuid('done_appointment_id'),
    /** The occurrence's version after the call (an undo needs it unchanged). */
    versionAfter: integer('version_after').notNull(),
    undoneAt: at('undone_at'),
    /** Null: made before A-10-03; read as `none`. */
    voice: text('voice').$type<(typeof QUEUE_CALL_VOICE)[number]>(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'queue_call_pkey', columns: [t.tenantId, t.id] }),
    index('queue_call_tenant_id_queue_id_at_idx').on(t.tenantId, t.queueId, t.at),
    foreignKey({
      name: 'queue_call_occurrence_fk',
      columns: [t.tenantId, t.queueId],
      foreignColumns: [queueOccurrence.tenantId, queueOccurrence.id],
    }),
    foreignKey({
      name: 'queue_call_appointment_fk',
      columns: [t.tenantId, t.appointmentId],
      foreignColumns: [appointment.tenantId, appointment.id],
    }),
    foreignKey({
      name: 'queue_call_done_appointment_fk',
      columns: [t.tenantId, t.doneAppointmentId],
      foreignColumns: [appointment.tenantId, appointment.id],
    }),
    foreignKey({
      name: 'queue_call_room_fk',
      columns: [t.tenantId, t.roomId],
      foreignColumns: [room.tenantId, room.id],
    }),
    foreignKey({
      name: 'queue_call_device_fk',
      columns: [t.tenantId, t.deviceId],
      foreignColumns: [memberDevice.tenantId, memberDevice.id],
    }),
    check('queue_call_kind_check', sql`${t.kind} in (${sql.raw(keys(QUEUE_CALL_KINDS))})`),
    check(
      'queue_call_voice_check',
      sql`${t.voice} is null or ${t.voice} in (${sql.raw(keys(QUEUE_CALL_VOICE))})`,
    ),
    check('queue_call_ticket_number_check', sql`${t.ticketNumber} >= 1`),
    check('queue_call_version_after_check', sql`${t.versionAfter} >= 1`),
    check(
      'queue_call_recall_check',
      sql`${t.kind} = 'call' or (${t.doneAppointmentId} is null and ${t.undoneAt} is null)`,
    ),
  ],
);

export const queueDelay = pgTable(
  'queue_delay',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().defaultRandom(),
    queueId: uuid('queue_id').notNull(),
    kind: text('kind').$type<(typeof QUEUE_DELAY_KINDS)[number]>().notNull(),
    minutes: integer('minutes'),
    reason: text('reason').$type<(typeof QUEUE_DELAY_REASONS)[number]>(),
    recordedBy: uuid('recorded_by').notNull(),
    deviceId: uuid('device_id'),
    at: at('at').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'queue_delay_pkey', columns: [t.tenantId, t.id] }),
    index('queue_delay_tenant_id_queue_id_at_idx').on(t.tenantId, t.queueId, t.at),
    foreignKey({
      name: 'queue_delay_occurrence_fk',
      columns: [t.tenantId, t.queueId],
      foreignColumns: [queueOccurrence.tenantId, queueOccurrence.id],
    }),
    foreignKey({
      name: 'queue_delay_device_fk',
      columns: [t.tenantId, t.deviceId],
      foreignColumns: [memberDevice.tenantId, memberDevice.id],
    }),
    check('queue_delay_kind_check', sql`${t.kind} in (${sql.raw(keys(QUEUE_DELAY_KINDS))})`),
    check(
      'queue_delay_minutes_check',
      sql`(${t.kind} = 'minutes') = (${t.minutes} is not null)
        and (${t.minutes} is null or ${t.minutes} between 5 and 180)`,
    ),
    check(
      'queue_delay_reason_check',
      sql`${t.reason} is null or ${t.reason} in (${sql.raw(keys(QUEUE_DELAY_REASONS))})`,
    ),
  ],
);

export const queueDoctorRoom = pgTable(
  'queue_doctor_room',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().defaultRandom(),
    memberId: uuid('member_id').notNull(),
    branchId: uuid('branch_id').notNull(),
    roomDate: date('room_date', { mode: 'string' }).notNull(),
    /** Null: cleared, back to the default room. */
    roomId: uuid('room_id'),
    setBy: uuid('set_by').notNull(),
    setAt: at('set_at').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'queue_doctor_room_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('queue_doctor_room_member_branch_date_key').on(
      t.tenantId,
      t.memberId,
      t.branchId,
      t.roomDate,
    ),
    index('queue_doctor_room_tenant_id_branch_id_room_date_idx').on(
      t.tenantId,
      t.branchId,
      t.roomDate,
    ),
    foreignKey({
      name: 'queue_doctor_room_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'queue_doctor_room_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    foreignKey({
      name: 'queue_doctor_room_room_fk',
      columns: [t.tenantId, t.roomId],
      foreignColumns: [room.tenantId, room.id],
    }),
  ],
);
