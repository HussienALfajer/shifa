// Appointments (spec A-04 criteria 10–15, 26; slice A-04-04; OD-152): a chart booked with a doctor
// member in a branch for a type, either a slot (start, end, end + buffer) or a number of a queue
// shift occurrence (date and the shift's wall-clock start). The id is chosen by the client (a
// replay of the same id and body answers the stored row). Tenant tables: tenant_id leads every key
// and index, ENABLE + FORCE RLS with the tenant policy (custom migration), an isolation case each.
// The custom migration adds the exclusion constraints that make a double booking of a doctor or a
// room impossible (active, not overbooked, slot bookings; any branch) and the merged-chart guard.
// `note` is administrative text typed by staff: never in audit data, logs or errors. Each change
// writes an `appointment_event` row (codes only). Queue numbers come from one counter row per
// doctor × branch × shift occurrence, taken in the booking's transaction and never given back.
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
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, updatedAt } from './columns.ts';
import { patient } from './patients.ts';
import { tenant } from './platform.ts';
import { appointmentType, room } from './scheduling.ts';
import { branch, membership } from './tenancy.ts';

export const APPOINTMENT_STATUSES = [
  'booked',
  'confirmed',
  // A-05-02 (spec A-05 criterion 2): the day's states
  'waiting',
  'in_room',
  'done',
  'no_show',
  'cancelled',
] as const;
/** A-05-02: `walk_in` (spec A-05 criterion 1), added by A-05-03's walk-ins. */
export const APPOINTMENT_SOURCES = [
  'phone',
  'in_person',
  'walk_in',
  // A-11a-04 (spec A-11a criterion 23): booked by the patient, on the clinic's site or in the app
  'web',
  'app',
] as const;
export const APPOINTMENT_EVENT_KINDS = [
  'created',
  // A-04-05: the lifecycle and an A-03 merge moving the appointment to the kept chart
  'rescheduled',
  'confirmed',
  'cancelled',
  'moved_chart',
  // A-05-02 (spec A-05 criterion 2): the queue's moves (later A-05 slices write the rest)
  'arrived',
  'called',
  'recalled',
  'done',
  'done_undone',
  'back_to_waiting',
  'no_show',
  'no_show_undone',
  'emergency',
  'moved_in_queue',
  // A-11a-04: reception accepted what was booked online; the patient asked for another time
  'request_accepted',
  'move_requested',
  // A-11b-04: reception took back an arrival the patient had recorded
  'arrival_undone',
] as const;
/** A-04-05 (criteria 15, 34): «طلب المريض», «العيادة», «إجازة الطبيب», «أخرى». */
export const CANCEL_REASONS = [
  'patient_request',
  'clinic',
  'doctor_leave',
  'other',
  // A-11a-04 (spec A-11a criteria 22, 37), never a member's choice: a request declined, one nobody
  // answered, and an asked move that ended (accepted into the first appointment, or closed with it)
  'declined',
  'unanswered',
  'move_ended',
] as const;
export type CancelReasonKey = (typeof CANCEL_REASONS)[number];
/** A-11a-04: `waiting` holds its time and is neither reminded nor checked in; null: never asked. */
export const APPOINTMENT_APPROVALS = ['waiting', 'accepted'] as const;
/** A-11a-04 (criterion 39): why reception declined, as the patient reads it. */
export const DECLINE_REASONS = [
  'doctor_unavailable',
  'other_doctor',
  'call_us',
  'day_full',
] as const;
export type DeclineReasonKey = (typeof DECLINE_REASONS)[number];
export const CANCELLED_BY_KINDS = ['member', 'patient', 'system'] as const;
export type CancelledByKind = (typeof CANCELLED_BY_KINDS)[number];
/** A-04-05 (criterion 35): how a confirmation was given. */
export const CONFIRM_CHANNELS = ['phone', 'whatsapp', 'in_person', 'app'] as const;

const keys = (values: readonly string[]) => values.map((v) => `'${v}'`).join(', ');
const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const at = (name: string) => timestamp(name, { withTimezone: true });

export const appointment = pgTable(
  'appointment',
  {
    tenantId: tenantId(),
    /** Chosen by the client (criterion 11); unique within the clinic. */
    id: uuid('id').notNull(),
    patientId: uuid('patient_id').notNull(),
    /** The doctor member. */
    memberId: uuid('member_id').notNull(),
    branchId: uuid('branch_id').notNull(),
    typeId: uuid('type_id').notNull(),
    roomId: uuid('room_id'),
    /** A slot's start and end; a queue booking's shift occurrence. */
    startsAt: at('starts_at').notNull(),
    endsAt: at('ends_at').notNull(),
    /** The end with the type's buffer: the doctor and the room are busy until then. */
    bufferUntil: at('buffer_until').notNull(),
    /** B-02-04: its own length, booked for treatments of a dental plan; null: its type's. */
    durationMinutes: integer('duration_minutes'),
    status: text('status')
      .$type<(typeof APPOINTMENT_STATUSES)[number]>()
      .notNull()
      .default('booked'),
    source: text('source').$type<(typeof APPOINTMENT_SOURCES)[number]>().notNull(),
    note: text('note'),
    overbooked: boolean('overbooked').notNull().default(false),
    /** A queue booking: the occurrence's date, its shift's start (minutes) and the number. */
    queueDate: date('queue_date', { mode: 'string' }),
    queueShiftStart: integer('queue_shift_start'),
    queueNumber: integer('queue_number'),
    /** The number's expected time when it was given (criterion 9). */
    queueExpectedAt: at('queue_expected_at'),
    /** A-04-05: a cancellation's reason key, set exactly when cancelled; who and when. */
    cancelReason: text('cancel_reason').$type<(typeof CANCEL_REASONS)[number]>(),
    /** A user id (audit actor; no foreign key). */
    cancelledBy: uuid('cancelled_by'),
    cancelledAt: at('cancelled_at'),
    /** A-11a-04: whose act it was; `cancelled_by` is the nil UUID for a patient or the system. */
    cancelledByKind: text('cancelled_by_kind').$type<CancelledByKind>(),
    /** A-11a-04: set only where the clinic approves what is booked online. */
    approval: text('approval').$type<(typeof APPOINTMENT_APPROVALS)[number]>(),
    /** Until when a waiting request may be answered; then the system ends it. */
    decideBy: at('decide_by'),
    /** An asked move waiting for approval: the appointment that keeps its time until then. */
    moveOfId: uuid('move_of_id'),
    declineReason: text('decline_reason').$type<DeclineReasonKey>(),
    /** A-04-05: the channel of the confirmation, set when confirmed. */
    confirmedChannel: text('confirmed_channel').$type<(typeof CONFIRM_CHANNELS)[number]>(),
    /** sha256 of the create request (a replay with another body is refused). */
    createHash: text('create_hash').notNull(),
    /** User ids (audit actors; no foreign key). */
    createdBy: uuid('created_by').notNull(),
    updatedBy: uuid('updated_by').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'appointment_pkey', columns: [t.tenantId, t.id] }),
    foreignKey({
      name: 'appointment_patient_fk',
      columns: [t.tenantId, t.patientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'appointment_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'appointment_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    foreignKey({
      name: 'appointment_type_fk',
      columns: [t.tenantId, t.typeId],
      foreignColumns: [appointmentType.tenantId, appointmentType.id],
    }),
    foreignKey({
      name: 'appointment_room_fk',
      columns: [t.tenantId, t.roomId],
      foreignColumns: [room.tenantId, room.id],
    }),
    index('appointment_tenant_id_member_id_starts_at_idx').on(t.tenantId, t.memberId, t.startsAt),
    index('appointment_tenant_id_room_id_starts_at_idx').on(t.tenantId, t.roomId, t.startsAt),
    index('appointment_tenant_id_patient_id_idx').on(t.tenantId, t.patientId),
    uniqueIndex('appointment_queue_number_key')
      .on(t.tenantId, t.memberId, t.branchId, t.queueDate, t.queueShiftStart, t.queueNumber)
      .where(sql`${t.queueNumber} is not null`),
    check('appointment_ends_at_check', sql`${t.endsAt} > ${t.startsAt}`),
    check('appointment_buffer_until_check', sql`${t.bufferUntil} >= ${t.endsAt}`),
    check(
      'appointment_duration_check',
      sql`${t.durationMinutes} is null or ${t.durationMinutes} between 5 and 480`,
    ),
    check('appointment_status_check', sql`${t.status} in (${sql.raw(keys(APPOINTMENT_STATUSES))})`),
    check('appointment_source_check', sql`${t.source} in (${sql.raw(keys(APPOINTMENT_SOURCES))})`),
    check(
      'appointment_note_check',
      sql`${t.note} is null or char_length(${t.note}) between 1 and 200`,
    ),
    check(
      'appointment_queue_check',
      sql`(${t.queueDate} is null and ${t.queueShiftStart} is null and ${t.queueNumber} is null
          and ${t.queueExpectedAt} is null)
        or (${t.queueDate} is not null and ${t.queueShiftStart} between 0 and 1439
          and ${t.queueNumber} >= 1 and ${t.queueExpectedAt} is not null and ${t.roomId} is null)`,
    ),
    check('appointment_updated_at_check', sql`${t.updatedAt} >= ${t.createdAt}`),
    // A-04-05: the lifecycle's columns.
    check(
      'appointment_cancel_check',
      sql`(${t.status} = 'cancelled') = (${t.cancelReason} is not null
          and ${t.cancelledBy} is not null and ${t.cancelledAt} is not null)
        and (${t.cancelReason} is null or ${t.cancelReason} in (${sql.raw(keys(CANCEL_REASONS))}))`,
    ),
    check(
      'appointment_confirmed_channel_check',
      sql`(${t.status} <> 'confirmed' or ${t.confirmedChannel} is not null)
        and (${t.confirmedChannel} is null
          or ${t.confirmedChannel} in (${sql.raw(keys(CONFIRM_CHANNELS))}))`,
    ),
    // A-11a-04: requests, asked moves and who cancelled. Neither the patient nor the system is a
    // member, so their user is the nil UUID.
    foreignKey({
      name: 'appointment_move_of_fk',
      columns: [t.tenantId, t.moveOfId],
      foreignColumns: [t.tenantId, t.id],
    }),
    check(
      'appointment_approval_check',
      sql`(${t.approval} is null or ${t.approval} in (${sql.raw(keys(APPOINTMENT_APPROVALS))}))
        and (${t.approval} is not distinct from 'waiting') <= (${t.decideBy} is not null
          and ${t.source} in ('web', 'app') and ${t.status} in ('booked', 'cancelled'))
        and (${t.moveOfId} is null
          or (${t.approval} is not distinct from 'waiting' and ${t.moveOfId} <> ${t.id}))`,
    ),
    check(
      'appointment_decline_check',
      sql`(${t.cancelReason} is not distinct from 'declined') = (${t.declineReason} is not null)
        and (${t.declineReason} is null
          or ${t.declineReason} in (${sql.raw(keys(DECLINE_REASONS))}))`,
    ),
    check(
      'appointment_cancelled_by_kind_check',
      sql`(${t.cancelledByKind} is null or (${t.status} = 'cancelled'
          and ${t.cancelledByKind} in (${sql.raw(keys(CANCELLED_BY_KINDS))})))
        and (${t.cancelledByKind} is null or ${t.cancelledByKind} = 'member'
          or ${t.cancelledBy} = '00000000-0000-0000-0000-000000000000')`,
    ),
    uniqueIndex('appointment_move_waiting_key')
      .on(t.tenantId, t.moveOfId)
      .where(sql`${t.status} = 'booked'`),
    index('appointment_tenant_id_decide_by_waiting_idx')
      .on(t.tenantId, t.decideBy)
      .where(sql`${t.approval} = 'waiting' and ${t.status} = 'booked'`),
    // «مواعيد تحتاج نقلاً» and the calendar read active appointments by branch and by type.
    index('appointment_tenant_id_branch_id_starts_at_active_idx')
      .on(t.tenantId, t.branchId, t.startsAt)
      .where(sql`${t.status} <> 'cancelled'`),
    index('appointment_tenant_id_type_id_starts_at_active_idx')
      .on(t.tenantId, t.typeId, t.startsAt)
      .where(sql`${t.status} <> 'cancelled'`),
  ],
);

/**
 * A-05-02 (spec A-05 criterion 27): a reception device, registered by a member and bound to their
 * session (`session_id`, the Better Auth session it serves now); every queue move records it.
 * `label` («استقبال-1») is unique among the clinic's active devices. Revoked, never deleted.
 */
export const memberDevice = pgTable(
  'member_device',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().defaultRandom(),
    memberId: uuid('member_id').notNull(),
    label: text('label').notNull(),
    /** The session the device is bound to now (identity's session id; no foreign key). */
    sessionId: uuid('session_id'),
    createdAt: createdAt(),
    revokedAt: at('revoked_at'),
  },
  (t) => [
    primaryKey({ name: 'member_device_pkey', columns: [t.tenantId, t.id] }),
    foreignKey({
      name: 'member_device_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    uniqueIndex('member_device_label_key')
      .on(t.tenantId, t.label)
      .where(sql`${t.revokedAt} is null`),
    uniqueIndex('member_device_session_key')
      .on(t.tenantId, t.sessionId)
      .where(sql`${t.sessionId} is not null`),
    index('member_device_tenant_id_member_id_idx').on(t.tenantId, t.memberId),
    check('member_device_label_check', sql`char_length(${t.label}) between 1 and 40`),
  ],
);

/** The history of an appointment: one row per change, codes and ids only (no note, no name). */
export const appointmentEvent = pgTable(
  'appointment_event',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: tenantId(),
    appointmentId: uuid('appointment_id').notNull(),
    kind: text('kind').$type<(typeof APPOINTMENT_EVENT_KINDS)[number]>().notNull(),
    at: at('at').notNull(),
    /** The user who made the change; null for the system (A-05-02: the automatic no-show). */
    by: uuid('by'),
    data: jsonb('data').$type<Record<string, string | number | boolean | null>>().notNull(),
    /** A-05-02 (spec A-05 criterion 27): the registered device and its own clock, if any. */
    deviceId: uuid('device_id'),
    deviceTime: at('device_time'),
  },
  (t) => [
    foreignKey({
      name: 'appointment_event_appointment_fk',
      columns: [t.tenantId, t.appointmentId],
      foreignColumns: [appointment.tenantId, appointment.id],
    }),
    foreignKey({
      name: 'appointment_event_device_fk',
      columns: [t.tenantId, t.deviceId],
      foreignColumns: [memberDevice.tenantId, memberDevice.id],
    }),
    index('appointment_event_tenant_id_appointment_id_at_idx').on(
      t.tenantId,
      t.appointmentId,
      t.at,
    ),
    check(
      'appointment_event_kind_check',
      sql`${t.kind} in (${sql.raw(keys(APPOINTMENT_EVENT_KINDS))})`,
    ),
    check('appointment_event_data_check', sql`octet_length(${t.data}::text) <= 1024`),
    // A-05-02 (security review L4): only the automatic no-show is the system's; every other
    // change names its member.
    // A-09-04: and the confirmation by the patient, who answered a reminder. A-11a-04: and what the
    // patient does online, and the end the system gives a request nobody answered.
    check(
      'appointment_event_by_check',
      sql`${t.by} is not null or ${t.kind} = 'no_show'
        or (${t.kind} in ('created', 'confirmed', 'rescheduled', 'cancelled', 'move_requested',
            'arrived')
          and coalesce(${t.data} ->> 'actor', '') in ('patient', 'system'))`,
    ),
  ],
);

/** The last number given in a queue shift occurrence of a doctor in a branch (criterion 13). */
export const appointmentQueueCounter = pgTable(
  'appointment_queue_counter',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: tenantId(),
    memberId: uuid('member_id').notNull(),
    branchId: uuid('branch_id').notNull(),
    queueDate: date('queue_date', { mode: 'string' }).notNull(),
    shiftStart: integer('shift_start').notNull(),
    lastNumber: integer('last_number').notNull(),
  },
  (t) => [
    unique('appointment_queue_counter_occurrence_key').on(
      t.tenantId,
      t.memberId,
      t.branchId,
      t.queueDate,
      t.shiftStart,
    ),
    foreignKey({
      name: 'appointment_queue_counter_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'appointment_queue_counter_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    check('appointment_queue_counter_shift_start_check', sql`${t.shiftStart} between 0 and 1439`),
    check('appointment_queue_counter_last_number_check', sql`${t.lastNumber} >= 1`),
  ],
);
