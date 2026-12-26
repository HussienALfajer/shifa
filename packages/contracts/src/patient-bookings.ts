// Booking and changing it as a patient (spec A-11a criteria 16, 20 to 28, 34, 36 to 39, 53, 59, 64;
// slice A-11a-04; the screen contract's rows of `A11Book` and `A11My`). Reads and changes reach this
// account's appointments only: another's answers 404. Price, staff rights and notes are refused in a
// body, not ignored. The site and the patient app call the same routes; what the app's session books
// carries the source `app`, whatever the request says (A-11b-04).
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { OptInInvite } from './messaging-shapes.ts';
import { NewPerson } from './patient-account.ts';
import {
  BookingBranch,
  BookingClinic,
  BookingQueue,
  BookingType,
  MyAppointment,
  MyDoctor,
  MyPerson,
  PATIENT_BOOKING_RULES,
} from './patient-booking-shapes.ts';
import { isPatientNamePart } from './patient-input.ts';
import { Fee, NextFree } from './public-shapes.ts';
import { QueueDelayReason } from './queue-card.ts';

const Stamp = z.iso.datetime();
const Cursor = z.string().min(1).max(300);

const whom = { person: NewPerson.optional(), personId: z.uuid().optional() };
const oneOfThem = (
  value: { person?: unknown; personId?: unknown },
  ctx: { addIssue: (issue: { code: 'custom'; path: string[] }) => void },
) => {
  if ((value.person === undefined) === (value.personId === undefined)) {
    ctx.addIssue({ code: 'custom', path: ['person'] });
  }
};

/** Someone typed now, or `personId` of one the account has booked for. */
export const ReviewBookingRequest = z
  .strictObject({ holdId: z.uuid(), ...whom })
  .superRefine(oneOfThem)
  .meta({ id: 'ReviewBookingRequest' });
export type ReviewBookingRequest = z.infer<typeof ReviewBookingRequest>;

/** What is about to be booked, in full, before anything is written (criterion 16). */
export const BookingReview = z
  .object({
    clinic: BookingClinic,
    branch: BookingBranch,
    doctor: MyDoctor,
    type: BookingType,
    startsAt: Stamp,
    queue: BookingQueue.nullable(),
    person: MyPerson,
    fee: Fee,
    /** Null of a number: until it is called. */
    changeUntil: Stamp.nullable(),
    needsApproval: z.boolean(),
    decideBy: Stamp.nullable(),
    /** «احضر قبل 10 دقائق»; null of a number, whose time is an estimate. */
    arriveBefore: Stamp.nullable(),
    bring: z.string().nullable(),
    /** This person has health answers and the clinic was never asked about (A-11b criterion 27). */
    askShareHealth: z.boolean(),
  })
  .meta({ id: 'BookingReview' });
export type BookingReview = z.infer<typeof BookingReview>;

/** `id` is the client's and is kept across retries: the same id again answers the same booking. */
export const ConfirmBookingRequest = z
  .strictObject({
    id: z.uuid(),
    holdId: z.uuid(),
    ...whom,
    /** Who books for someone else, as they write their name (criterion 34); null for oneself. */
    booker: z
      .string()
      .trim()
      .min(1)
      .max(PATIENT_BOOKING_RULES.bookerNameMax)
      .refine(isPatientNamePart)
      .nullable(),
    privacyVersion: z.int().min(1).max(100_000),
    /** The answer to `askShareHealth`; left out when it was not asked. */
    shareHealth: z.boolean().optional(),
  })
  .superRefine(oneOfThem)
  .meta({ id: 'ConfirmBookingRequest' });
export type ConfirmBookingRequest = z.infer<typeof ConfirmBookingRequest>;

export const BookedAppointment = MyAppointment.extend({
  /** The clinic's WhatsApp messages for a phone that never turned them on; else null. */
  optIn: OptInInvite.nullable(),
  /** Where the patient app is; null until it is published. */
  appLink: z.string().nullable(),
}).meta({ id: 'BookedAppointment' });
export type BookedAppointment = z.infer<typeof BookedAppointment>;

/**
 * `address`: one clinic's only, as its own site asks; an unknown one answers an empty list.
 * `personId`: one of the family's only.
 */
export const MyAppointmentsQuery = z
  .object({
    address: z.string().min(1).max(100).optional(),
    personId: z.uuid().optional(),
    cursor: Cursor.optional(),
  })
  .meta({ id: 'MyAppointmentsQuery' });

/** A clinic that could not be read just now: the others show. */
export const FailedClinic = z.object({ name: z.string() }).meta({ id: 'FailedClinic' });
export const MyAppointmentList = z
  .object({
    /** Soonest first; a request declined or unanswered stays here until its time. */
    upcoming: z.array(MyAppointment),
    /** Latest first, by page. */
    past: z.array(MyAppointment),
    nextCursor: Cursor.nullable(),
    failed: z.array(FailedClinic),
  })
  .meta({ id: 'MyAppointmentList' });
export type MyAppointmentList = z.infer<typeof MyAppointmentList>;

export const MyAppointmentDetail = MyAppointment.extend({
  /** The nearest free times after a decline or no answer (criterion 59); else empty. */
  nearest: z.array(NextFree),
}).meta({ id: 'MyAppointmentDetail' });
export type MyAppointmentDetail = z.infer<typeof MyAppointmentDetail>;

export const MyAppointmentParams = z.object({ id: z.uuid() }).meta({ id: 'MyAppointmentParams' });

/** `id`: of the asked move, the client's own, kept across retries. */
export const MoveMyAppointmentRequest = z
  .strictObject({ id: z.uuid(), startsAt: Stamp, expectedUpdatedAt: Stamp })
  .meta({ id: 'MoveMyAppointmentRequest' });
export type MoveMyAppointmentRequest = z.infer<typeof MoveMyAppointmentRequest>;
export const CancelMyAppointmentRequest = z
  .strictObject({ commandId: z.uuid(), expectedUpdatedAt: Stamp })
  .meta({ id: 'CancelMyAppointmentRequest' });
export type CancelMyAppointmentRequest = z.infer<typeof CancelMyAppointmentRequest>;

/**
 * `passed`: called and not found, or marked absent: ask at reception. `stopped`: the clinic
 * stopped the queue for now, and it may go on (OD-297). `day_off`: the doctor is away, or did not come
 * back. `cancelled`: today's appointment was cancelled.
 */
export const MyTurnState = z
  .enum([
    'before_arrival',
    'waiting',
    'called',
    'in_room',
    'done',
    'passed',
    'stopped',
    'day_off',
    'cancelled',
  ])
  .meta({ id: 'MyTurnState' });
/** `undone`: reception took back what the patient recorded, and records it itself from then on. */
export const TurnArrival = z.enum(['patient', 'staff', 'undone']).meta({ id: 'TurnArrival' });
export const TurnCall = z.object({ at: Stamp }).meta({ id: 'TurnCall' });
export const TurnAlerts = z
  .object({
    /** 2, 3, 5 or 10 ahead; null: not told. Before a choice, the clinic's own or the last one. */
    near: z.int().min(1).max(10).nullable(),
    travelMinutes: z.int().min(0).nullable(),
  })
  .meta({ id: 'TurnAlerts' });
export type TurnAlerts = z.infer<typeof TurnAlerts>;
export const MyTurnAct = z.enum(['check_in', 'cancel', 'alerts']).meta({ id: 'MyTurnAct' });
export type MyTurnAct = z.infer<typeof MyTurnAct>;
/** The day itself (criterion 28): what A-05's ticket page shows, and before the arrival too. */
export const MyTurn = z
  .object({
    state: MyTurnState,
    /** The number in the room now. */
    now: z.int().min(1).nullable(),
    /** Null of a time before its patient arrives. */
    yours: z.int().min(1).nullable(),
    ahead: z.int().min(0).nullable(),
    /** `ahead` counts the numbers before this one, because its patient has not arrived. */
    aheadEstimated: z.boolean(),
    startsAt: Stamp,
    expectedAt: Stamp.nullable(),
    delayMinutes: z.int().min(0).nullable(),
    /** A-11b-04. Where to go: the room, or the doctor's name. */
    room: z.string(),
    shiftStartsAt: Stamp,
    /** Why it is late, once the clinic said so. */
    delayReason: QueueDelayReason.nullable(),
    /** Null: not arrived. */
    arrival: TurnArrival.nullable(),
    /** The call and its recalls, oldest first. */
    calls: z.array(TurnCall),
    /** «متى أنطلق؟»: null without a travel time, or once it is no matter. */
    leaveAt: Stamp.nullable(),
    alerts: TurnAlerts,
    allowed: z.array(MyTurnAct),
    updatedAt: Stamp,
  })
  .meta({ id: 'MyTurn' });
export type MyTurn = z.infer<typeof MyTurn>;

const refused = { 404: ErrorEnvelope, 409: ErrorEnvelope, 429: ErrorEnvelope } as const;

export const patientBookingReview = defineContract({
  operationId: 'patientBookingReview',
  method: 'POST',
  path: '/patient/bookings/review',
  summary: 'What is about to be booked; nothing is written',
  request: { body: ReviewBookingRequest },
  // 409 `hold_ended`, `online_off`, `limit_reached` with `bookingLimit`, `call_clinic`.
  responses: { 200: BookingReview, ...refused },
});

export const patientBookingCreate = defineContract({
  operationId: 'patientBookingCreate',
  method: 'POST',
  path: '/patient/bookings',
  summary: 'Book what is held; the same id again answers the same booking',
  request: { body: ConfirmBookingRequest },
  // As the review, and 409 `slot_taken`, `queue_full` (with `nearest`), `privacy_changed`,
  // `appointment_id_taken`.
  responses: { 201: BookedAppointment, ...refused },
});

export const patientAppointments = defineContract({
  operationId: 'patientAppointments',
  method: 'GET',
  path: '/patient/appointments',
  summary: 'What this account booked, in one clinic or in all',
  request: { query: MyAppointmentsQuery },
  responses: { 200: MyAppointmentList },
});

export const patientAppointment = defineContract({
  operationId: 'patientAppointment',
  method: 'GET',
  path: '/patient/appointments/:id',
  summary: 'One appointment of this account',
  request: { params: MyAppointmentParams },
  responses: { 200: MyAppointmentDetail, 404: ErrorEnvelope },
});

export const patientAppointmentMove = defineContract({
  operationId: 'patientAppointmentMove',
  method: 'POST',
  path: '/patient/appointments/:id/move',
  summary: 'Move to another free time, at once or as a request while the old time stays',
  request: { params: MyAppointmentParams, body: MoveMyAppointmentRequest },
  // 409 `slot_taken` (with `nearest`), `overlaps_own`, `too_late`, `moves_used`, `move_waiting`,
  // `online_off`, `call_clinic`, `not_movable`, `stale`.
  responses: { 200: MyAppointment, ...refused },
});

export const patientAppointmentCancel = defineContract({
  operationId: 'patientAppointmentCancel',
  method: 'POST',
  path: '/patient/appointments/:id/cancel',
  summary: 'Cancel until the deadline; a number until its check-in; a request while it waits',
  request: { params: MyAppointmentParams, body: CancelMyAppointmentRequest },
  // 409 `too_late`, `already_called`, `stale`, `call_clinic` while the clinic is suspended.
  responses: { 200: MyAppointment, ...refused },
});

export const patientAppointmentTurn = defineContract({
  operationId: 'patientAppointmentTurn',
  method: 'GET',
  path: '/patient/appointments/:id/turn',
  summary: 'The turn on the day',
  request: { params: MyAppointmentParams },
  // 409 `not_today`: another day, or a request that waits; one cancelled today answers `cancelled`.
  responses: { 200: MyTurn, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
