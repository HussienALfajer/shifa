// Scheduling setup (spec A-04 criteria 2, 3, 21, 23, 24; slice A-04-02; screen contract rows of
// `A04Types` and `A04Rooms`): a branch's rooms, chairs and devices and the clinic's appointment
// types. Names are what the owner typed: they travel in bodies only, never in a URL, a log or an
// audit row. Both are archived and restored, never deleted; every write after the add sends
// `expectedUpdatedAt` (409 `stale`). A folded duplicate answers 409 `name_taken` with
// `existingName`. The counts that read appointments (`usedCount`, `lastUsedAt`, `futureCount`,
// `todayCount`, `movedToNeedsMoving`) and the previews are A-04-05's.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { DEFAULT_TIME_ZONE, isIanaTimeZone } from './time-zone.ts';

export { DEFAULT_TIME_ZONE, isIanaTimeZone };

/**
 * A zone the runtime knows (criterion 1); anything else fails with the reason `time_zone`
 * (400 `validation_failed`, `details[].reason`).
 */
export const IanaTimeZone = z
  .string()
  .refine(isIanaTimeZone, { params: { reason: 'time_zone' } })
  .meta({ id: 'IanaTimeZone', description: 'An IANA time zone name, e.g. `Asia/Damascus`.' });

/** The booking palette (criterion 21): a type's colour; tokens `shifa-color-booking-<key>-*`. */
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
export const BookingColour = z.enum(BOOKING_COLOURS).meta({ id: 'BookingColour' });
export type BookingColour = z.infer<typeof BookingColour>;

/** «غرفة», «كرسي أسنان», «جهاز» (criterion 2). */
export const ROOM_KINDS = ['room', 'chair', 'device'] as const;
export const RoomKind = z.enum(ROOM_KINDS).meta({ id: 'RoomKind' });
export type RoomKind = z.infer<typeof RoomKind>;

/** Starter sets per specialty for a clinic with no type yet (improvement 32). */
export const STARTER_SETS = ['general', 'dental', 'orthopedics'] as const;
export const StarterSet = z.enum(STARTER_SETS).meta({ id: 'StarterSet' });
export type StarterSet = z.infer<typeof StarterSet>;

/** The limits of the setup forms, shared with the database checks. */
export const SCHEDULING_RULES = {
  nameMax: 60,
  durationMin: 5,
  durationMax: 240,
  bufferMax: 60,
  /** Doctors or rooms one type names at most. */
  linksMax: 50,
  /** Rooms one order names at most. */
  orderMax: 200,
} as const;

/** 1 to 60 characters, not only spaces (trimmed by the server). */
const SetupName = z.string().max(SCHEDULING_RULES.nameMax).regex(/\S/);
const Stamp = z.iso.datetime();
const ListFlag = z.stringbool().default(false);

// ---------------------------------------------------------------------------------------------
// Rooms

export const Room = z
  .object({
    id: z.uuid(),
    branchId: z.uuid(),
    name: z.string(),
    kind: RoomKind,
    /** Its column in the calendar's room view, from 0, among the branch's rooms (gap 34). */
    order: z.int().min(0),
    /** The active appointment types that use this room, by name (improvement 35). */
    typeNames: z.array(z.string()),
    /** Active bookings today in the branch's zone (improvement 35; A-04-05). */
    todayCount: z.int().min(0),
    /** Active future bookings, which a rename keeps (gap 35; A-04-05). */
    futureCount: z.int().min(0),
    /** On an archive's answer: the bookings it sent to «مواعيد تحتاج نقلاً» (A-04-05). */
    movedToNeedsMoving: z.int().min(0).optional(),
    archivedAt: Stamp.nullable(),
    updatedAt: Stamp,
  })
  .meta({ id: 'Room' });
export type Room = z.infer<typeof Room>;

/** Active and archived rooms of one branch (the branch select's counts, gap 33). */
export const RoomBranchCount = z
  .object({ branchId: z.uuid(), active: z.int().min(0), archived: z.int().min(0) })
  .meta({ id: 'RoomBranchCount' });

/** By order, active ones first; `countsByBranch` for every branch of the clinic with a room. */
export const RoomList = z
  .object({ items: z.array(Room), countsByBranch: z.array(RoomBranchCount) })
  .meta({ id: 'RoomList' });
export type RoomList = z.infer<typeof RoomList>;

export const RoomListQuery = z
  .object({ branchId: z.uuid(), archived: ListFlag })
  .meta({ id: 'RoomListQuery' });

export const CreateRoomRequest = z
  .object({ branchId: z.uuid(), name: SetupName, kind: RoomKind })
  .meta({ id: 'CreateRoomRequest' });
export type CreateRoomRequest = z.infer<typeof CreateRoomRequest>;

/** Rename or change the kind; appointments keep the room (gap 35). */
export const UpdateRoomRequest = z
  .object({ name: SetupName.optional(), kind: RoomKind.optional(), expectedUpdatedAt: Stamp })
  .meta({ id: 'UpdateRoomRequest' });
export type UpdateRoomRequest = z.infer<typeof UpdateRoomRequest>;

/** Every active room of the branch once, in the new order. */
export const RoomOrderRequest = z
  .object({ branchId: z.uuid(), ids: z.array(z.uuid()).max(SCHEDULING_RULES.orderMax) })
  .meta({ id: 'RoomOrderRequest' });
export type RoomOrderRequest = z.infer<typeof RoomOrderRequest>;

/** Archive or restore a room or a type: the stamp the screen read. */
export const SchedulingArchiveRequest = z
  .object({ expectedUpdatedAt: Stamp })
  .meta({ id: 'SchedulingArchiveRequest' });
export type SchedulingArchiveRequest = z.infer<typeof SchedulingArchiveRequest>;

export const SchedulingIdParams = z.object({ id: z.uuid() }).meta({ id: 'SchedulingIdParams' });

// ---------------------------------------------------------------------------------------------
// Appointment types

/**
 * A type (criterion 3). `doctorIds` null: every doctor offers it (`doctorNames` empty); else the
 * chosen doctor members, `doctorNames` in the same order. `roomIds`: the rooms it may use (none:
 * no room needed), `roomNames` and `roomBranchIds` in the same order.
 */
export const AppointmentType = z
  .object({
    id: z.uuid(),
    name: z.string(),
    durationMinutes: z.int(),
    bufferMinutes: z.int(),
    colour: BookingColour,
    doctorIds: z.array(z.uuid()).nullable(),
    doctorNames: z.array(z.string()),
    roomIds: z.array(z.uuid()),
    roomNames: z.array(z.string()),
    roomBranchIds: z.array(z.uuid()),
    /** Bookings of the type not cancelled, the last start before now (improvement 33; A-04-05). */
    usedCount: z.int().min(0),
    lastUsedAt: Stamp.nullable(),
    /** Future bookings, which keep their duration on an edit (gap 30; A-04-05). */
    futureCount: z.int().min(0),
    archivedAt: Stamp.nullable(),
    updatedAt: Stamp,
    /**
     * The service a visit of this type starts its invoice with (SCH-05), linked from the price
     * list (A-06-04a, gap 52); null when none.
     */
    defaultServiceId: z.uuid().nullable(),
  })
  .meta({ id: 'AppointmentType' });
export type AppointmentType = z.infer<typeof AppointmentType>;

export const AppointmentTypeCounts = z
  .object({ active: z.int().min(0), archived: z.int().min(0) })
  .meta({ id: 'AppointmentTypeCounts' });

/** By name (Arabic order), active ones first; the clinic's counts whatever is shown. */
export const AppointmentTypeList = z
  .object({ items: z.array(AppointmentType), counts: AppointmentTypeCounts })
  .meta({ id: 'AppointmentTypeList' });
export type AppointmentTypeList = z.infer<typeof AppointmentTypeList>;

export const AppointmentTypeListQuery = z
  .object({ archived: ListFlag })
  .meta({ id: 'AppointmentTypeListQuery' });

const typeFields = {
  name: SetupName,
  durationMinutes: z.int().min(SCHEDULING_RULES.durationMin).max(SCHEDULING_RULES.durationMax),
  bufferMinutes: z.int().min(0).max(SCHEDULING_RULES.bufferMax),
  colour: BookingColour,
  /** null: all doctors; else 1 to 50 doctor members. */
  doctorIds: z.array(z.uuid()).min(1).max(SCHEDULING_RULES.linksMax).nullable(),
  roomIds: z.array(z.uuid()).max(SCHEDULING_RULES.linksMax),
};

export const CreateAppointmentTypeRequest = z
  .object(typeFields)
  .meta({ id: 'CreateAppointmentTypeRequest' });
export type CreateAppointmentTypeRequest = z.infer<typeof CreateAppointmentTypeRequest>;

/** Only the fields given change; a duration or buffer change applies to new bookings (gap 30). */
export const UpdateAppointmentTypeRequest = z
  .object({
    name: typeFields.name.optional(),
    durationMinutes: typeFields.durationMinutes.optional(),
    bufferMinutes: typeFields.bufferMinutes.optional(),
    colour: typeFields.colour.optional(),
    doctorIds: typeFields.doctorIds.optional(),
    roomIds: typeFields.roomIds.optional(),
    expectedUpdatedAt: Stamp,
  })
  .meta({ id: 'UpdateAppointmentTypeRequest' });
export type UpdateAppointmentTypeRequest = z.infer<typeof UpdateAppointmentTypeRequest>;

export const StarterSetRequest = z.object({ set: StarterSet }).meta({ id: 'StarterSetRequest' });
export type StarterSetRequest = z.infer<typeof StarterSetRequest>;

// ---------------------------------------------------------------------------------------------
// Routes

export const schedulingRoomsList = defineContract({
  operationId: 'schedulingRoomsList',
  method: 'GET',
  path: '/scheduling/rooms',
  summary: 'A branch’s rooms, chairs and devices by order',
  request: { query: RoomListQuery },
  // 403 `branch_not_held` (a booking role outside the branch) or `forbidden` (archived ones are
  // the owner's).
  responses: { 200: RoomList, 404: ErrorEnvelope },
});

export const schedulingRoomsCreate = defineContract({
  operationId: 'schedulingRoomsCreate',
  method: 'POST',
  path: '/scheduling/rooms',
  summary: 'Add a room, chair or device to a branch (last in its order)',
  request: { body: CreateRoomRequest },
  // 409 `name_taken` (with `existingName`), `branch_archived`.
  responses: { 201: Room, 400: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const schedulingRoomsUpdate = defineContract({
  operationId: 'schedulingRoomsUpdate',
  method: 'PATCH',
  path: '/scheduling/rooms/:id',
  summary: 'Rename a room or change its kind',
  request: { params: SchedulingIdParams, body: UpdateRoomRequest },
  // 409 `name_taken`, `stale`.
  responses: { 200: Room, 400: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const schedulingRoomsOrder = defineContract({
  operationId: 'schedulingRoomsOrder',
  method: 'PUT',
  path: '/scheduling/rooms/order',
  summary: 'Order a branch’s active rooms',
  request: { body: RoomOrderRequest },
  // 409 `order_changed` (the ids are not exactly the branch's active rooms).
  responses: { 200: RoomList, 400: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const schedulingRoomsArchive = defineContract({
  operationId: 'schedulingRoomsArchive',
  method: 'POST',
  path: '/scheduling/rooms/:id/archive',
  summary: 'Archive a room: no longer offered; never deleted',
  request: { params: SchedulingIdParams, body: SchedulingArchiveRequest },
  // 409 `already_archived`, `stale`.
  responses: { 200: Room, 400: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const schedulingRoomsRestore = defineContract({
  operationId: 'schedulingRoomsRestore',
  method: 'POST',
  path: '/scheduling/rooms/:id/restore',
  summary: 'Restore an archived room (last in its branch’s order)',
  request: { params: SchedulingIdParams, body: SchedulingArchiveRequest },
  // 409 `not_archived`, `name_taken`, `branch_archived`, `stale`.
  responses: { 200: Room, 400: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const schedulingTypesList = defineContract({
  operationId: 'schedulingTypesList',
  method: 'GET',
  path: '/scheduling/appointment-types',
  summary: 'The clinic’s appointment types by name',
  request: { query: AppointmentTypeListQuery },
  // 403 `forbidden`: archived ones are the owner's.
  responses: { 200: AppointmentTypeList },
});

export const schedulingTypesCreate = defineContract({
  operationId: 'schedulingTypesCreate',
  method: 'POST',
  path: '/scheduling/appointment-types',
  summary: 'Add an appointment type',
  request: { body: CreateAppointmentTypeRequest },
  // 400 on `body.doctorIds` (not doctor members) or `body.roomIds` (not active rooms);
  // 409 `name_taken` (with `existingName`).
  responses: { 201: AppointmentType, 400: ErrorEnvelope, 409: ErrorEnvelope },
});

export const schedulingTypesStarter = defineContract({
  operationId: 'schedulingTypesStarter',
  method: 'POST',
  path: '/scheduling/appointment-types/starter',
  summary: 'Add a specialty’s starter set of types to a clinic that has none',
  request: { body: StarterSetRequest },
  // 409 `types_exist` (any type, archived ones included).
  responses: { 201: AppointmentTypeList, 400: ErrorEnvelope, 409: ErrorEnvelope },
});

export const schedulingTypesUpdate = defineContract({
  operationId: 'schedulingTypesUpdate',
  method: 'PATCH',
  path: '/scheduling/appointment-types/:id',
  summary: 'Edit an appointment type',
  request: { params: SchedulingIdParams, body: UpdateAppointmentTypeRequest },
  // 400 as the add; 409 `name_taken`, `stale`.
  responses: { 200: AppointmentType, 400: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const schedulingTypesArchive = defineContract({
  operationId: 'schedulingTypesArchive',
  method: 'POST',
  path: '/scheduling/appointment-types/:id/archive',
  summary: 'Archive an appointment type: booked appointments keep it',
  request: { params: SchedulingIdParams, body: SchedulingArchiveRequest },
  // 409 `already_archived`, `stale`.
  responses: { 200: AppointmentType, 400: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const schedulingTypesRestore = defineContract({
  operationId: 'schedulingTypesRestore',
  method: 'POST',
  path: '/scheduling/appointment-types/:id/restore',
  summary: 'Restore an archived appointment type',
  request: { params: SchedulingIdParams, body: SchedulingArchiveRequest },
  // 409 `not_archived`, `name_taken`, `stale`.
  responses: { 200: AppointmentType, 400: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
