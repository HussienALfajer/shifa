// Scheduling setup (spec A-04 criteria 2, 3, 21, 23; slice A-04-02; OD-150): a branch's rooms,
// chairs and devices, and the clinic's appointment types with the doctors who offer them and the
// rooms they may use. Tenant tables: tenant_id leads every key and index, ENABLE + FORCE RLS with
// the tenant policy (custom migration), an isolation case each. Rooms and types are archived,
// never deleted (no DELETE for shifa_app); the link rows are deleted when a type drops a doctor or
// a room. `name_key` is the name as the API folds it (`placeKey()` of @shifa/contracts), unique
// among the active rows (rooms in their branch, types in the clinic). Names are what the owner
// typed: they never reach audit data, logs or errors.
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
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
import { service } from './billing-services.ts';
import { createdAt, updatedAt } from './columns.ts';
import { tenant } from './platform.ts';
import { branch, membership } from './tenancy.ts';

export const ROOM_KINDS = ['room', 'chair', 'device'] as const;
export const BOOKING_COLOURS = [
  'teal',
  'blue',
  'indigo',
  'plum',
  'rose',
  'amber',
  'olive',
  'slate',
] as const;

const quoted = (values: readonly string[]) => values.map((v) => `'${v}'`).join(', ');
const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const at = (name: string) => timestamp(name, { withTimezone: true });

const nameChecks = (table: string, name: unknown, key: unknown) => [
  check(
    `${table}_name_check`,
    sql`char_length(${name}) between 1 and 60 and ${name} = btrim(${name})`,
  ),
  check(`${table}_name_key_check`, sql`char_length(${key}) between 1 and 60`),
];

export const room = pgTable(
  'room',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: tenantId(),
    branchId: uuid('branch_id').notNull(),
    name: text('name').notNull(),
    nameKey: text('name_key').notNull(),
    kind: text('kind').$type<(typeof ROOM_KINDS)[number]>().notNull(),
    /** Its column in the calendar's room view, from 0, within its branch. */
    position: integer('position').notNull(),
    archivedAt: at('archived_at'),
    /** User ids of who added and who last saved (audit actors; no foreign key). */
    createdBy: uuid('created_by').notNull(),
    updatedBy: uuid('updated_by').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique('room_tenant_id_id_key').on(t.tenantId, t.id),
    foreignKey({
      name: 'room_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    uniqueIndex('room_tenant_id_branch_id_name_key_active_key')
      .on(t.tenantId, t.branchId, t.nameKey)
      .where(sql`${t.archivedAt} is null`),
    index('room_tenant_id_branch_id_position_idx').on(t.tenantId, t.branchId, t.position),
    ...nameChecks('room', t.name, t.nameKey),
    check('room_kind_check', sql`${t.kind} in (${sql.raw(quoted(ROOM_KINDS))})`),
    check('room_position_check', sql`${t.position} between 0 and 9999`),
    check('room_updated_at_check', sql`${t.updatedAt} >= ${t.createdAt}`),
  ],
);

export const appointmentType = pgTable(
  'appointment_type',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: tenantId(),
    name: text('name').notNull(),
    nameKey: text('name_key').notNull(),
    durationMinutes: integer('duration_minutes').notNull(),
    bufferMinutes: integer('buffer_minutes').notNull().default(0),
    colour: text('colour').$type<(typeof BOOKING_COLOURS)[number]>().notNull(),
    /** True: every doctor offers it (no doctor rows); false: the doctors in its link rows. */
    allDoctors: boolean('all_doctors').notNull().default(true),
    /**
     * The service a visit of this type starts its invoice with (SCH-05; A-06-04a). Set from the
     * price list (gap 52), cleared when that service is deactivated.
     */
    defaultServiceId: uuid('default_service_id'),
    archivedAt: at('archived_at'),
    createdBy: uuid('created_by').notNull(),
    updatedBy: uuid('updated_by').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    /** What a patient who booked online brings (A-11a-02), saved apart from the type's own form. */
    bring: text('bring'),
    bringVersion: integer('bring_version').notNull().default(0),
    bringCommandId: uuid('bring_command_id'),
  },
  (t) => [
    check(
      'appointment_type_bring_check',
      sql`(${t.bring} is null or char_length(${t.bring}) between 1 and 200) and ${t.bringVersion} >= 0`,
    ),
    unique('appointment_type_tenant_id_id_key').on(t.tenantId, t.id),
    uniqueIndex('appointment_type_tenant_id_name_key_active_key')
      .on(t.tenantId, t.nameKey)
      .where(sql`${t.archivedAt} is null`),
    ...nameChecks('appointment_type', t.name, t.nameKey),
    foreignKey({
      name: 'appointment_type_default_service_fk',
      columns: [t.tenantId, t.defaultServiceId],
      foreignColumns: [service.tenantId, service.id],
    }),
    index('appointment_type_tenant_id_default_service_id_idx').on(t.tenantId, t.defaultServiceId),
    check('appointment_type_duration_check', sql`${t.durationMinutes} between 5 and 240`),
    check('appointment_type_buffer_check', sql`${t.bufferMinutes} between 0 and 60`),
    check(
      'appointment_type_colour_check',
      sql`${t.colour} in (${sql.raw(quoted(BOOKING_COLOURS))})`,
    ),
    check('appointment_type_updated_at_check', sql`${t.updatedAt} >= ${t.createdAt}`),
  ],
);

/** A doctor member who offers a type (only when the type is not for all doctors). */
export const appointmentTypeDoctor = pgTable(
  'appointment_type_doctor',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: tenantId(),
    typeId: uuid('type_id').notNull(),
    memberId: uuid('member_id').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique('appointment_type_doctor_tenant_id_type_id_member_id_key').on(
      t.tenantId,
      t.typeId,
      t.memberId,
    ),
    foreignKey({
      name: 'appointment_type_doctor_type_fk',
      columns: [t.tenantId, t.typeId],
      foreignColumns: [appointmentType.tenantId, appointmentType.id],
    }),
    foreignKey({
      name: 'appointment_type_doctor_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    index('appointment_type_doctor_tenant_id_member_id_idx').on(t.tenantId, t.memberId),
  ],
);

/** A room a type may use; none: the type needs no room. */
export const appointmentTypeRoom = pgTable(
  'appointment_type_room',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: tenantId(),
    typeId: uuid('type_id').notNull(),
    roomId: uuid('room_id').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique('appointment_type_room_tenant_id_type_id_room_id_key').on(
      t.tenantId,
      t.typeId,
      t.roomId,
    ),
    foreignKey({
      name: 'appointment_type_room_type_fk',
      columns: [t.tenantId, t.typeId],
      foreignColumns: [appointmentType.tenantId, appointmentType.id],
    }),
    foreignKey({
      name: 'appointment_type_room_room_fk',
      columns: [t.tenantId, t.roomId],
      foreignColumns: [room.tenantId, room.id],
    }),
    index('appointment_type_room_tenant_id_room_id_idx').on(t.tenantId, t.roomId),
  ],
);
