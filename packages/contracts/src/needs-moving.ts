// «مواعيد تحتاج نقلاً» and the previews of the settings that feed it (spec A-04 criteria 2, 5, 16,
// 22–24, 29, 30, 36; slice A-04-05 part 2; screen contract rows of `A04NeedsMoving` and the
// settings boards). Every future active appointment that no longer fits is listed with its cause,
// computed on each read and never stored, so an item leaves by itself when its cause goes; nothing
// is ever cancelled automatically (OD-152). A preview computes what a save would do and stores
// nothing.
import { z } from 'zod';
import { AppointmentCard } from './appointments.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import {
  CreateScheduleExceptionRequest,
  ScheduleExceptionParams,
  UpdateScheduleExceptionRequest,
} from './schedule-exceptions.ts';
import { SetScheduleRequest } from './schedules.ts';
import { IanaTimeZone } from './scheduling.ts';

const Stamp = z.iso.datetime();
const Count = z.int().min(0);

/**
 * Why an appointment no longer fits, the first that holds in this order: the doctor no longer works
 * in the branch, a branch closure, the doctor's leave, its room archived, its type no longer offered
 * by the doctor or no longer using its room, the hours changed (outside every shift, or in a shift of
 * the other mode). An archived type moves nothing (criterion 24).
 */
export const NeedsMovingCause = z
  .enum([
    'doctor_left_branch',
    'branch_closure',
    'doctor_leave',
    'room_archived',
    'type_limits',
    'hours_changed',
  ])
  .meta({ id: 'NeedsMovingCause' });
export type NeedsMovingCause = z.infer<typeof NeedsMovingCause>;

export const NEEDS_MOVING_RULES = {
  /** Items whose `nearest` is computed (the rest answer null), so the list stays one read. */
  nearestMax: 50,
  /** Items a preview names at most. */
  previewItemsMax: 20,
  /** Dates of a schedule preview. */
  firstDatesMax: 3,
} as const;

export const NeedsMovingQuery = z
  .object({
    branchId: z.uuid(),
    cause: NeedsMovingCause.optional(),
    doctorId: z.uuid().optional(),
  })
  .meta({ id: 'NeedsMovingQuery' });

export const NeedsMovingCountQuery = z
  .object({ branchId: z.uuid() })
  .meta({ id: 'NeedsMovingCountQuery' });

/** The chart's phone for the row's call and WhatsApp (improvements 18, 20). */
export const NeedsMovingPatient = AppointmentCard.shape.patient
  .extend({ contactPhone: z.string() })
  .meta({ id: 'NeedsMovingPatient' });

/** The first free time with the same doctor and type within 31 days (improvement 19). */
export const NearestFree = z
  .object({ start: Stamp, roomId: z.uuid().nullable() })
  .meta({ id: 'NearestFree' });

/**
 * One appointment to move. `causeDetail`: the room's name, or the closure's reason text or key,
 * else null; `causeAt`: when the cause was added (the exception, the room's archive, the type's or
 * week's save, the schedule's archive). `past`: its time went by under a leave or a closure while
 * nobody moved it; it can only be cancelled (`nearest` null).
 */
export const NeedsMovingItem = AppointmentCard.extend({
  patient: NeedsMovingPatient,
  cause: NeedsMovingCause,
  causeDetail: z.string().nullable(),
  causeAt: Stamp,
  past: z.boolean(),
  nearest: NearestFree.nullable(),
}).meta({ id: 'NeedsMovingItem' });
export type NeedsMovingItem = z.infer<typeof NeedsMovingItem>;

export const NeedsMovingCauseCount = z
  .object({ cause: NeedsMovingCause, count: Count })
  .meta({ id: 'NeedsMovingCauseCount' });

export const NeedsMovingDoctorCount = z
  .object({ memberId: z.uuid(), name: z.string(), count: Count })
  .meta({ id: 'NeedsMovingDoctorCount' });

/** The counts by cause and by doctor are before the filters (the two Selects). */
export const NeedsMovingCounts = z
  .object({
    total: Count,
    byCause: z.array(NeedsMovingCauseCount),
    byDoctor: z.array(NeedsMovingDoctorCount),
  })
  .meta({ id: 'NeedsMovingCounts' });

/** Nearest appointment first (criterion 36), then the ones whose time went by, latest first. */
export const NeedsMoving = z
  .object({
    timeZone: z.string(),
    clinicPhone: z.string().nullable(),
    counts: NeedsMovingCounts,
    items: z.array(NeedsMovingItem),
  })
  .meta({ id: 'NeedsMoving' });
export type NeedsMoving = z.infer<typeof NeedsMoving>;

export const NeedsMovingCount = z.object({ count: Count }).meta({ id: 'NeedsMovingCount' });
export type NeedsMovingCount = z.infer<typeof NeedsMovingCount>;

// ---------------------------------------------------------------------------------------------
// Previews (compute only, store nothing)

/** A week save's impact (improvement 27): bookings it sends to the list, the first dates. */
export const SchedulePreview = z
  .object({
    affectedCount: Count,
    firstDates: z.array(z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/)),
  })
  .meta({ id: 'SchedulePreview' });
export type SchedulePreview = z.infer<typeof SchedulePreview>;

export const PreviewAppointmentPatient = z
  .object({ displayName: z.string() })
  .meta({ id: 'PreviewAppointmentPatient' });

export const PreviewAppointmentType = z
  .object({ name: z.string() })
  .meta({ id: 'PreviewAppointmentType' });

/** A booking an exception would move: its start, or its queue number. */
export const PreviewAppointment = z
  .object({
    appointmentId: z.uuid(),
    start: Stamp,
    number: z.int().min(1).nullable(),
    patient: PreviewAppointmentPatient,
    type: PreviewAppointmentType,
  })
  .meta({ id: 'PreviewAppointment' });
export type PreviewAppointment = z.infer<typeof PreviewAppointment>;

/** An exception's impact (improvement 28); `inactive`: an extra shift in a leave or closure. */
export const ExceptionPreview = z
  .object({ affectedCount: Count, items: z.array(PreviewAppointment), inactive: z.boolean() })
  .meta({ id: 'ExceptionPreview' });
export type ExceptionPreview = z.infer<typeof ExceptionPreview>;

export const TypePreviewRequest = z
  .object({ doctorIds: z.array(z.uuid()).nullable(), roomIds: z.array(z.uuid()) })
  .meta({ id: 'TypePreviewRequest' });
export type TypePreviewRequest = z.infer<typeof TypePreviewRequest>;

export const AffectedByDoctor = z
  .object({ memberId: z.uuid(), name: z.string(), count: Count })
  .meta({ id: 'AffectedByDoctor' });

export const AffectedByRoom = z
  .object({ roomId: z.uuid(), name: z.string(), count: Count })
  .meta({ id: 'AffectedByRoom' });

/** Removing doctors or rooms from a type (gap 31): what no longer fits, by doctor and room. */
export const AppointmentTypePreview = z
  .object({
    affectedCount: Count,
    byDoctor: z.array(AffectedByDoctor),
    byRoom: z.array(AffectedByRoom),
  })
  .meta({ id: 'AppointmentTypePreview' });
export type AppointmentTypePreview = z.infer<typeof AppointmentTypePreview>;

/** Before archiving a room (gap 33): its future bookings and the types that use it. */
export const RoomArchivePreview = z
  .object({ futureCount: Count, typeNames: z.array(z.string()) })
  .meta({ id: 'RoomArchivePreview' });
export type RoomArchivePreview = z.infer<typeof RoomArchivePreview>;

export const TimeZonePreviewRequest = z
  .object({ timeZone: IanaTimeZone })
  .meta({ id: 'TimeZonePreviewRequest' });
export type TimeZonePreviewRequest = z.infer<typeof TimeZonePreviewRequest>;

/**
 * A zone change's impact (gaps 36, 37): whether the offset differs now or within a year, the future
 * bookings (shown at another hour when it does) and those that would fall outside the hours
 * (instants kept, weekly hours wall-clock).
 */
export const TimeZonePreview = z
  .object({ offsetDiffers: z.boolean(), futureCount: Count, outsideHoursCount: Count })
  .meta({ id: 'TimeZonePreview' });
export type TimeZonePreview = z.infer<typeof TimeZonePreview>;

const IdParams = z.object({ id: z.uuid() }).meta({ id: 'NeedsMovingIdParams' });

// ---------------------------------------------------------------------------------------------
// Routes. The list and its count: `appointments.manage` in the branch (a doctor their own
// appointments). The previews: as the save they precede.

export const schedulingNeedsMoving = defineContract({
  operationId: 'schedulingNeedsMoving',
  method: 'GET',
  path: '/scheduling/needs-moving',
  summary: 'Future appointments that no longer fit, with their cause and nearest free time',
  request: { query: NeedsMovingQuery },
  responses: { 200: NeedsMoving, 404: ErrorEnvelope },
});

export const schedulingNeedsMovingCount = defineContract({
  operationId: 'schedulingNeedsMovingCount',
  method: 'GET',
  path: '/scheduling/needs-moving/count',
  summary: 'How many appointments need moving in this member’s scope',
  background: true,
  request: { query: NeedsMovingCountQuery },
  responses: { 200: NeedsMovingCount, 404: ErrorEnvelope },
});

export const schedulingSchedulePreview = defineContract({
  operationId: 'schedulingSchedulePreview',
  method: 'POST',
  path: '/scheduling/schedules/:id/preview',
  summary: 'How many bookings a week save would send to «مواعيد تحتاج نقلاً»',
  request: { params: IdParams, body: SetScheduleRequest },
  responses: { 200: SchedulePreview, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const schedulingExceptionsPreview = defineContract({
  operationId: 'schedulingExceptionsPreview',
  method: 'POST',
  path: '/scheduling/exceptions/preview',
  summary: 'The bookings a leave, extra shift or closure would move',
  request: { body: CreateScheduleExceptionRequest },
  responses: { 200: ExceptionPreview, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

/**
 * An edit's impact (A-04-08 review B2): what the PATCH with the same body would send to «مواعيد
 * تحتاج نقلاً», the item compared with its stored row (never with itself), the edit's checks and
 * refusals (`stale`, `exception_past`, `exception_overlap`, `shift_overlap`, `effective_date`).
 */
export const schedulingExceptionEditPreview = defineContract({
  operationId: 'schedulingExceptionEditPreview',
  method: 'POST',
  path: '/scheduling/exceptions/:id/preview',
  summary: 'The bookings an edit of a leave, extra shift or closure would move',
  request: { params: ScheduleExceptionParams, body: UpdateScheduleExceptionRequest },
  responses: { 200: ExceptionPreview, 400: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const schedulingTypePreview = defineContract({
  operationId: 'schedulingTypePreview',
  method: 'POST',
  path: '/scheduling/appointment-types/:id/preview',
  summary: 'The bookings that no longer fit a type’s doctors and rooms',
  request: { params: IdParams, body: TypePreviewRequest },
  responses: { 200: AppointmentTypePreview, 404: ErrorEnvelope },
});

export const schedulingRoomArchivePreview = defineContract({
  operationId: 'schedulingRoomArchivePreview',
  method: 'GET',
  path: '/scheduling/rooms/:id/archive-preview',
  summary: 'A room’s future bookings and the types that use it, before archiving it',
  request: { params: IdParams },
  responses: { 200: RoomArchivePreview, 404: ErrorEnvelope },
});

export const branchesTimeZonePreview = defineContract({
  operationId: 'branchesTimeZonePreview',
  method: 'POST',
  path: '/branches/:id/time-zone-preview',
  summary: 'The bookings a branch zone change shows at another hour or puts outside the hours',
  request: { params: IdParams, body: TimeZonePreviewRequest },
  responses: { 200: TimeZonePreview, 404: ErrorEnvelope },
});
