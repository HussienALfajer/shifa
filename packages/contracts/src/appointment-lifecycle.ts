// An appointment's lifecycle (spec A-04 criteria 15, 17, 34, 35; slice A-04-05 part 1; screen
// contract rows of `A04Detail` and «نقل» of `A04Book`): the detail with its history and what the
// member may do, and the three changes, confirm (with its channel), cancel (with one of four reason
// keys, no free text) and reschedule (the same id; a queue move takes the next number of its new
// occurrence). Every change sends the `updatedAt` it read: after someone else's change it answers
// 409 `stale` naming who and when. A cancelled appointment answers 409 `appointment_cancelled`; a
// booked or confirmed one whose time has passed may only be cancelled (409 `appointment_past`).
import { z } from 'zod';
import { DeclineReason, OnlineSource } from './appointment-status.ts';
import { AppointmentCard, AppointmentPatient, QueueChoice } from './appointments.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { Sex } from './patient-card.ts';
import { Fee } from './public-shapes.ts';

const Stamp = z.iso.datetime();

/** How a confirmation was given (criterion 35): a call, WhatsApp, or at the desk. */
export const ConfirmChannel = z
  .enum(['phone', 'whatsapp', 'in_person'])
  .meta({ id: 'ConfirmChannel' });
export type ConfirmChannel = z.infer<typeof ConfirmChannel>;

/** «طلب المريض», «العيادة», «إجازة الطبيب», «أخرى» (criteria 15, 34). */
export const CancelReason = z
  .enum(['patient_request', 'clinic', 'doctor_leave', 'other'])
  .meta({ id: 'CancelReason' });
export type CancelReason = z.infer<typeof CancelReason>;

/**
 * Why a cancelled appointment ended, in an answer: a member's or the patient's reason, or (A-11a-04) a
 * request declined, one nobody answered, and an asked move that ended with its answer or with the
 * appointment it would have moved.
 */
export const AppointmentEndReason = z
  .enum([
    'patient_request',
    'clinic',
    'doctor_leave',
    'other',
    'declined',
    'unanswered',
    'move_ended',
  ])
  .meta({ id: 'AppointmentEndReason' });
export type AppointmentEndReason = z.infer<typeof AppointmentEndReason>;

/**
 * A line of «سجل الموعد». `moved_chart`: the chart was merged into another (A-03-08). The queue's
 * moves (spec A-05 criterion 2): `arrived`, `called`, `recalled`, `done`, `done_undone`,
 * `back_to_waiting`, `no_show`, `no_show_undone`, `emergency`, `moved_in_queue`.
 */
export const AppointmentAction = z
  .enum([
    'created',
    'overbooked',
    'rescheduled',
    'confirmed',
    'cancelled',
    'moved_chart',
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
    // The patient's answers to a reminder (A-09-04), from the replies themselves: asked to cancel,
    // the request declined, an answer that was neither word.
    'cancel_requested',
    'request_kept',
    'unclear_reply',
    // Online (A-11a-04): the clinic accepted the request; the patient asked for another time.
    'request_accepted',
    'move_requested',
    // Reception took back an arrival the patient recorded in the app (A-11b-04).
    'arrival_undone',
  ])
  .meta({ id: 'AppointmentAction' });
export type AppointmentAction = z.infer<typeof AppointmentAction>;

/**
 * Who made a change: a member, the system (the automatic no-show, A-05 criterion 4), or the patient,
 * who answered a reminder (A-09-04).
 */
export const HistoryActorKind = z
  .enum(['member', 'system', 'patient'])
  .meta({ id: 'HistoryActorKind' });
export type HistoryActorKind = z.infer<typeof HistoryActorKind>;

/**
 * One change, newest first in the detail. `actorName`: the member's name as the clinic typed it
 * (null when not a member: support, removed, the system). `from`: the previous start of a
 * reschedule; `fromQueueNumber` and `queueNumber`: a queue booking's numbers before and after
 * (spec gap 12); `reason` a cancellation's key; `channel` a confirmation's. A-05: `actorKind`;
 * `deviceLabel` the registered device the change came from (null before A-05 or without one);
 * `deviceTime` the device's own time, only when it differs from `at` by more than a minute;
 * `ticketNumber` the ticket number a queue move gave or kept.
 */
export const AppointmentHistoryEntry = z
  .object({
    at: Stamp,
    actorName: z.string().nullable(),
    action: AppointmentAction,
    from: Stamp.nullable(),
    fromQueueNumber: z.int().min(1).nullable(),
    queueNumber: z.int().min(1).nullable(),
    reason: AppointmentEndReason.nullable(),
    channel: ConfirmChannel.nullable(),
    actorKind: HistoryActorKind,
    /** Where the patient did it online: «المريض · ويب» (A-11a-04). */
    source: OnlineSource.nullable(),
    deviceLabel: z.string().nullable(),
    deviceTime: Stamp.nullable(),
    ticketNumber: z.int().min(1).nullable(),
  })
  .meta({ id: 'AppointmentHistoryEntry' });
export type AppointmentHistoryEntry = z.infer<typeof AppointmentHistoryEntry>;

/**
 * Which changes this member may make now (role, status, time, a support session's reading).
 * A-05: `arrive` («حضر», or the undo of a no-show) and `noShow` («لم يحضر»).
 */
export const AppointmentAllowed = z
  .object({
    confirm: z.boolean(),
    reschedule: z.boolean(),
    cancel: z.boolean(),
    arrive: z.boolean(),
    noShow: z.boolean(),
  })
  .meta({ id: 'AppointmentAllowed' });
export type AppointmentAllowed = z.infer<typeof AppointmentAllowed>;

/**
 * Why «حضر» and «لم يحضر» are closed on an appointment (A-05 criteria 3, 39): `not_today` (a
 * booking of another day), `outside_arrival_window` (its shift ended more than an hour ago).
 */
export const QueueDayRefusal = z
  .enum(['not_today', 'outside_arrival_window'])
  .meta({ id: 'QueueDayRefusal' });
export type QueueDayRefusal = z.infer<typeof QueueDayRefusal>;

/** An arrival more than 10 minutes after the slot (A-05 criteria 5, 39): placed by arrival. */
export const LateArrival = z.object({ minutes: z.int().min(11) }).meta({ id: 'LateArrival' });

export const BookedFor = z.enum(['self', 'family']).meta({ id: 'BookedFor' });
/** What booking online said of an appointment (A-11a criteria 34, 36). */
export const AppointmentOnline = z
  .object({
    bookedFor: BookedFor,
    /** Who booked for someone else, as they wrote it; null for themselves or in a support session. */
    bookerName: z.string().nullable(),
    phoneVerified: z.boolean(),
    /** As the patient saw it; the final fee is the clinic's. */
    shownFee: Fee,
  })
  .meta({ id: 'AppointmentOnline' });
export type AppointmentOnline = z.infer<typeof AppointmentOnline>;

/** The chart that a chart made online looks like: compare, then join or keep (criterion 20). */
export const SimilarChart = z
  .object({ patientId: z.uuid(), fileNumber: z.int().min(1), noShows: z.int().min(0) })
  .meta({ id: 'SimilarChart' });
export type SimilarChart = z.infer<typeof SimilarChart>;

/** The chart as the detail names it: the line under the name, and the phone for a call. */
export const AppointmentDetailPatient = AppointmentPatient.extend({
  sex: Sex,
  birthDate: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/),
  /** Only for a member who manages the appointment (null for readers). */
  contactPhone: z.string().nullable(),
}).meta({ id: 'AppointmentDetailPatient' });

/**
 * An appointment opened (the `A04Detail` drawer); also the answer of every change. `note` is the
 * booking's administrative note; `clinicPhone` the branch's phone for the WhatsApp message built on
 * the client (criterion 35), null when the branch has none.
 */
export const AppointmentDetail = AppointmentCard.extend({
  patient: AppointmentDetailPatient,
  note: z.string().nullable(),
  cancelReason: AppointmentEndReason.nullable(),
  cancelledByName: z.string().nullable(),
  cancelledAt: Stamp.nullable(),
  /** Only with `declined` (A-11a-04). */
  declineReason: DeclineReason.nullable(),
  /** Null unless booked online (A-11a-04). */
  online: AppointmentOnline.nullable(),
  /** Only for a member who answers requests, while nobody said which it is (A-11a-04). */
  similar: SimilarChart.nullable(),
  history: z.array(AppointmentHistoryEntry),
  allowed: AppointmentAllowed,
  clinicPhone: z.string().nullable(),
  /**
   * A-05: why «حضر» and «لم يحضر» are closed by the day, or null; on a done visit (A-05-14),
   * `not_today` when it was not today, so its reopen is closed too.
   */
  dayRefusal: QueueDayRefusal.nullable(),
  lateArrival: LateArrival.nullable(),
}).meta({ id: 'AppointmentDetail' });
export type AppointmentDetail = z.infer<typeof AppointmentDetail>;

/** `replyId` (A-09-04): the patient's reply this answers; it needs `messages.send` too. */
export const ConfirmAppointmentRequest = z
  .strictObject({
    channel: ConfirmChannel,
    expectedUpdatedAt: Stamp,
    replyId: z.uuid().optional(),
  })
  .meta({ id: 'ConfirmAppointmentRequest' });
export type ConfirmAppointmentRequest = z.infer<typeof ConfirmAppointmentRequest>;

/** A reason key only: no free text (criterion 34). `replyId`: the cancel request it accepts. */
export const CancelAppointmentRequest = z
  .strictObject({
    reason: CancelReason,
    expectedUpdatedAt: Stamp,
    replyId: z.uuid().optional(),
  })
  .meta({ id: 'CancelAppointmentRequest' });
export type CancelAppointmentRequest = z.infer<typeof CancelAppointmentRequest>;

/** The time a cancellation freed, to book for another patient at once (A-09 criterion 55). */
export const FreedPlace = z
  .object({ doctorId: z.uuid(), startsAt: Stamp, minutes: z.int().min(1) })
  .meta({ id: 'FreedPlace' });
export type FreedPlace = z.infer<typeof FreedPlace>;

/** `freed` is null for a queue number, an overbooking, and a time that already passed. */
export const CancelledAppointment = AppointmentDetail.extend({
  freed: FreedPlace.nullable(),
}).meta({ id: 'CancelledAppointment' });
export type CancelledAppointment = z.infer<typeof CancelledAppointment>;

/**
 * «نقل»: the same appointment to `start` (a slot) or `queue` (the next number of that occurrence)
 * with `doctorId` and `typeId`, in its branch. `roomId` null: the first free room of the type.
 * `overbook`: as for a booking (`appointments.overbook`).
 */
export const RescheduleAppointmentRequest = z
  .object({
    doctorId: z.uuid(),
    typeId: z.uuid(),
    start: Stamp.nullable(),
    queue: QueueChoice.nullable(),
    roomId: z.uuid().nullable(),
    overbook: z.boolean(),
    expectedUpdatedAt: Stamp,
  })
  .superRefine((value, ctx) => {
    if ((value.start === null) === (value.queue === null)) {
      ctx.addIssue({ code: 'custom', path: ['start'] });
    }
  })
  .meta({ id: 'RescheduleAppointmentRequest' });
export type RescheduleAppointmentRequest = z.infer<typeof RescheduleAppointmentRequest>;

export const AppointmentIdParams = z.object({ id: z.uuid() }).meta({ id: 'AppointmentIdParams' });

// ---------------------------------------------------------------------------------------------
// Routes. The detail: `appointments.view` (a doctor: their own, another doctor's answers 404,
// OD-155). The changes: `appointments.manage` in the appointment's branch (403 `branch_not_held`
// in another), a doctor their own calendar only.

export const appointmentsDetail = defineContract({
  operationId: 'appointmentsDetail',
  method: 'GET',
  path: '/appointments/:id',
  summary: 'An appointment with its history and what this member may do',
  request: { params: AppointmentIdParams },
  responses: { 200: AppointmentDetail, 404: ErrorEnvelope },
});

export const appointmentsConfirm = defineContract({
  operationId: 'appointmentsConfirm',
  method: 'POST',
  path: '/appointments/:id/confirm',
  summary: 'Confirm an appointment with the channel the patient confirmed on',
  // 409 `stale`, `appointment_cancelled`, `appointment_past`, `conflict` (already confirmed);
  // `reply_handled` with who.
  request: { params: AppointmentIdParams, body: ConfirmAppointmentRequest },
  responses: { 200: AppointmentDetail, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const appointmentsCancel = defineContract({
  operationId: 'appointmentsCancel',
  method: 'POST',
  path: '/appointments/:id/cancel',
  summary: 'Cancel an appointment with a reason; its time (or queue place) is free at once',
  // 409 `stale`, `appointment_cancelled`; `reply_handled` with who.
  request: { params: AppointmentIdParams, body: CancelAppointmentRequest },
  responses: { 200: CancelledAppointment, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const appointmentsReschedule = defineContract({
  operationId: 'appointmentsReschedule',
  method: 'POST',
  path: '/appointments/:id/reschedule',
  summary: 'Move an appointment (same id) to another time, queue shift, doctor or type',
  // As a booking: 409 `slot_taken`, `outside_hours`, `shift_full`, `overbook_limit`; 400 `past`,
  // `not_offered`, `room_not_of_type`; and 409 `stale`, `appointment_cancelled`,
  // `appointment_past`.
  request: { params: AppointmentIdParams, body: RescheduleAppointmentRequest },
  responses: { 200: AppointmentDetail, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
