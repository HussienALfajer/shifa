// The day of an appointment in the app (spec A-11b criteria 15 to 20, 40, 46, 47, 59, 68, 75; slice
// A-11b-04; the screen contract's `A11bHome`, `A11bAppointments`, `A11bLive`). «الرئيسية», confirming,
// how near to be told, arriving by the code on the branch's screen, and the live channel. The live
// view itself is `GET /patient/appointments/:id/turn`; its signal carries no figure and no person, so
// the app reads again, and every 20 seconds without the socket.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { MyAppointment } from './patient-booking-shapes.ts';
import { MyAppointmentParams, MyTurn } from './patient-bookings.ts';
import { QueueCommandRequest, QueueMoveResult } from './queue.ts';

const Stamp = z.iso.datetime();

export const PATIENT_DAY_RULES = {
  upcomingMax: 3,
  /** Self check-in opens this long before the time. */
  checkInHours: 2,
  /** Tries of a check-in code in an hour. */
  checkInTries: 10,
  /** «تفضّل» ends by itself. */
  calledMinutes: 5,
  pollSeconds: 20,
  travelMax: 240,
} as const;

/** `turn` null: it could not be read just now, or the clinic is not available. */
export const HomeTurn = z
  .object({ appointment: MyAppointment, turn: MyTurn.nullable() })
  .meta({ id: 'HomeTurn' });
/** Papers not opened yet: whose and from which clinic, never what they are. */
export const HomeNewPapers = z
  .object({ personId: z.uuid(), clinicName: z.string(), count: z.int().min(1) })
  .meta({ id: 'HomeNewPapers' });
export const PatientHome = z
  .object({
    /** Of today, soonest first. */
    turns: z.array(HomeTurn),
    /** The next three after them. */
    upcoming: z.array(MyAppointment),
    /** All that are to come, today's included. */
    total: z.int().min(0),
    newPapers: z.array(HomeNewPapers),
    /** Inbox lines not read. */
    unread: z.int().min(0),
    /** People of the family whose file waits for their consent. */
    consentNeeded: z.array(z.uuid()),
    /** Clinics that could not be read just now. */
    unavailable: z.array(z.string()),
  })
  .meta({ id: 'PatientHome' });
export type PatientHome = z.infer<typeof PatientHome>;

export const patientHome = defineContract({
  operationId: 'patientHome',
  method: 'GET',
  path: '/patient/home',
  summary: 'Today’s turns, what is next and what is new, over every clinic',
  responses: { 200: PatientHome },
});

/**
 * `expectedUpdatedAt`: of the appointment, or as the reminder brought it. `pressedAt`: when the patient
 * pressed it, by the phone's clock; a phone without internet sends it later, and a cancellation
 * they asked the clinic for after it stays open.
 */
export const ConfirmMyAppointment = z
  .strictObject({
    commandId: z.uuid(),
    expectedUpdatedAt: Stamp,
    pressedAt: Stamp.optional(),
  })
  .meta({ id: 'ConfirmMyAppointment' });
export type ConfirmMyAppointment = z.infer<typeof ConfirmMyAppointment>;

export const patientAppointmentConfirm = defineContract({
  operationId: 'patientAppointmentConfirm',
  method: 'POST',
  path: '/patient/appointments/:id/confirm',
  summary: '«تأكيد»: the patient comes; a time they have not seen is never confirmed',
  request: { params: MyAppointmentParams, body: ConfirmMyAppointment },
  // 409 `not_active`, `stale`, `call_clinic` while the clinic is suspended.
  responses: { 200: MyAppointment, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const patientMoveWithdraw = defineContract({
  operationId: 'patientMoveWithdraw',
  method: 'DELETE',
  path: '/patient/appointments/:id/move',
  summary: 'Withdraw a move that waits for the clinic; the appointment keeps its time',
  request: { params: MyAppointmentParams },
  // 409 `request_handled`: answered, or none waits; `call_clinic` while the clinic is suspended.
  responses: { 200: MyAppointment, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

/** Both are remembered for the next appointment. */
export const SaveTurnAlerts = z
  .strictObject({
    /** Tell me when this many are ahead; null: do not. */
    near: z.union([z.literal(2), z.literal(3), z.literal(5), z.literal(10)]).nullable(),
    /** «متى أنطلق؟»: how far I am; null: do not tell me. */
    travelMinutes: z.int().min(5).max(PATIENT_DAY_RULES.travelMax).nullable(),
  })
  .meta({ id: 'SaveTurnAlerts' });
export type SaveTurnAlerts = z.infer<typeof SaveTurnAlerts>;

export const patientTurnAlerts = defineContract({
  operationId: 'patientTurnAlerts',
  method: 'PUT',
  path: '/patient/appointments/:id/alerts',
  summary: 'When to be told that my turn is near, and when to leave',
  request: { params: MyAppointmentParams, body: SaveTurnAlerts },
  // 409 `not_active`: over, or it waits for the clinic; `not_today`.
  responses: { 200: MyTurn, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

// Arriving by the code on the branch's screen.
export const CheckInRequest = z
  .strictObject({
    commandId: z.uuid(),
    /** As scanned or typed. */
    code: z.string().min(1).max(64),
    /** Who arrived, after `choose`. */
    appointmentIds: z.array(z.uuid()).min(1).max(20).optional(),
  })
  .meta({ id: 'CheckInRequest' });
export type CheckInRequest = z.infer<typeof CheckInRequest>;
export const CheckedIn = z
  .object({
    appointmentId: z.uuid(),
    at: Stamp,
    /** The number taken now, or the one it had. */
    number: z.int().min(1).nullable(),
  })
  .meta({ id: 'CheckedIn' });
/** Exactly one of the two holds something: several people have an appointment here today. */
export const CheckInResult = z
  .object({ arrived: z.array(CheckedIn), choose: z.array(MyAppointment) })
  .meta({ id: 'CheckInResult' });
export type CheckInResult = z.infer<typeof CheckInResult>;

export const patientCheckIn = defineContract({
  operationId: 'patientCheckIn',
  method: 'POST',
  path: '/patient/check-in',
  summary: '«سجّل وصولي»: by the code of the day on the branch’s waiting-room screen',
  request: { body: CheckInRequest },
  // 409 `code_invalid` (of another clinic or another day), `too_early` with `opensAt`,
  // `nothing_today`, `approval_waiting`, `check_in_off`, `reception_only`; 429 after ten tries.
  responses: { 200: CheckInResult, 409: ErrorEnvelope, 429: ErrorEnvelope },
});

export const UndoArrivalRequest = z
  .strictObject({
    ...QueueCommandRequest.shape,
    /** The queue's version the row was read with. */
    expectVersion: z.int().min(0),
  })
  .meta({ id: 'UndoArrivalRequest' });
export type UndoArrivalRequest = z.infer<typeof UndoArrivalRequest>;

export const queueUndoArrival = defineContract({
  operationId: 'queueUndoArrival',
  method: 'POST',
  path: '/appointments/:id/undo-arrival',
  summary: 'Take back an arrival the patient recorded, until the call; the number stays',
  request: { params: MyAppointmentParams, body: UndoArrivalRequest },
  // 409 `already_called`, `not_self_recorded`, `stale` (with `card`), `command_id_taken`.
  responses: { 200: QueueMoveResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

/** One channel per live turn; the app keeps polling where `channels` misses one. */
export const PatientRealtimeToken = z
  .object({
    token: z.string().min(1).max(4096),
    expiresAt: z.iso.datetime({ offset: true }),
    channels: z.array(z.string().regex(/^turn:[0-9a-f-]{36}:[0-9a-f-]{36}$/)),
    url: z.string().regex(/^\/(?!\/)[A-Za-z0-9/_-]*$/),
  })
  .meta({ id: 'PatientRealtimeToken' });
export type PatientRealtimeToken = z.infer<typeof PatientRealtimeToken>;

export const patientRealtimeToken = defineContract({
  operationId: 'patientRealtimeToken',
  method: 'GET',
  path: '/patient/realtime-token',
  summary: 'A short-lived connection token for the live turns of today',
  // 409 `not_today`: no turn is live; 503 `realtime_unavailable`.
  responses: { 200: PatientRealtimeToken, 409: ErrorEnvelope, 503: ErrorEnvelope },
});
