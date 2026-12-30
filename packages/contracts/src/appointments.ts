// Free time and booking (spec A-04 criteria 8–14, 26, 31–33; slice A-04-04; screen contract rows
// «موعد جديد» of `A04Book`). Instants are ISO date-times (UTC); dates are ISO dates and times
// wall-clock `HH:mm` of the branch's zone, whose IANA name every answer carries. A shift
// occurrence is named by its date and `shiftId`, the wall-clock start of the shift on that date
// (shifts of one doctor in a branch never overlap on a date, so the pair is unique). Free time is
// computed, never stored; it carries no patient data. A booking's id is chosen by the client and
// kept across retries: the same id and body again answer the stored appointment.
import { z } from 'zod';
import {
  AppointmentReply,
  AppointmentSource,
  AppointmentStatus,
  ConfirmedVia,
  DeclineReason,
  OnlineSource,
  WaitingApproval,
} from './appointment-status.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { ShiftMode, WallTime } from './schedules.ts';

export {
  AppointmentReply,
  AppointmentSource,
  AppointmentStatus,
  ConfirmedVia,
  DeclineReason,
  OnlineSource,
  WaitingApproval,
};

/** The sources a booking takes (criterion 33): a walk-in comes through the queue (A-05). */
export const BookingSource = z.enum(['phone', 'in_person']).meta({ id: 'BookingSource' });
export type BookingSource = z.infer<typeof BookingSource>;

export const APPOINTMENT_RULES = {
  noteMax: 200,
  /** Of an appointment that takes a length of its own: for treatments of a plan (B-02-04). */
  minutesMin: 5,
  minutesMax: 480,
  planItemsMax: 40,
  /** Dates one free-time answer covers at most. */
  daysMax: 31,
} as const;

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const realDate = (day: string): boolean => {
  const [y = 0, m = 0, d = 0] = day.split('-').map(Number);
  const at = new Date(Date.UTC(y, m - 1, d));
  return at.getUTCFullYear() === y && at.getUTCMonth() === m - 1 && at.getUTCDate() === d;
};
const Day = z.string().regex(DATE).refine(realDate);
const Stamp = z.iso.datetime();
const Minutes = z.int().min(APPOINTMENT_RULES.minutesMin).max(APPOINTMENT_RULES.minutesMax);
/** Control, format and line-separator characters (NUL, bidi overrides): never in a note. */
const HIDDEN = /[\p{C}\p{Zl}\p{Zp}]/u;

export const AppointmentDoctor = z
  .object({ memberId: z.uuid(), name: z.string() })
  .meta({ id: 'AppointmentDoctor' });

/** `noShowCount`: the chart's no-shows in this clinic (spec A-05 criterion 13). */
export const AppointmentPatient = z
  .object({
    id: z.uuid(),
    displayName: z.string(),
    fileNumber: z.int().min(1),
    noShowCount: z.int().min(0),
  })
  .meta({ id: 'AppointmentPatient' });

export const AppointmentTypeRef = z
  .object({
    id: z.uuid(),
    name: z.string(),
    durationMinutes: z.int(),
    colour: z.string(),
  })
  .meta({ id: 'AppointmentTypeRef' });

export const AppointmentRoom = z
  .object({ id: z.uuid(), name: z.string() })
  .meta({ id: 'AppointmentRoom' });

/**
 * A queue booking's number, its expected time and its shift occurrence (criteria 9, 13). A slot
 * appointment has one from its arrival (A-05 criterion 7): `number` is then its ticket number from
 * the occurrence's counter and `expectedAt` its slot start until A-05-04 computes it. `arrivedAt`
 * once the patient arrived; `ahead` the patients waiting before them while they wait, else null.
 */
export const AppointmentQueue = z
  .object({
    number: z.int().min(1),
    expectedAt: Stamp,
    shiftStart: Stamp,
    shiftEnd: Stamp,
    arrivedAt: Stamp.nullable(),
    ahead: z.int().min(0).nullable(),
  })
  .meta({ id: 'AppointmentQueue' });

/**
 * An appointment in an answer (the screen contract's `AppointmentCard`). `start` and `end` are the
 * slot, or for a queue booking its shift occurrence; a queue booking takes no room (criterion 31).
 */
export const AppointmentCard = z
  .object({
    id: z.uuid(),
    branchId: z.uuid(),
    doctor: AppointmentDoctor,
    patient: AppointmentPatient,
    type: AppointmentTypeRef,
    room: AppointmentRoom.nullable(),
    start: Stamp,
    end: Stamp,
    queue: AppointmentQueue.nullable(),
    status: AppointmentStatus,
    overbooked: z.boolean(),
    source: AppointmentSource,
    updatedAt: Stamp,
    /** A-09-04: the patient's answer that waits for a person. */
    reply: AppointmentReply.nullable(),
    /** A-09-04: null while nobody confirmed this time, and once cancelled. */
    confirmedVia: ConfirmedVia.nullable(),
    /** A-11a-04: an online booking or move that waits for the clinic; null: it stands. */
    approval: WaitingApproval.nullable(),
  })
  .meta({ id: 'AppointmentCard' });
export type AppointmentCard = z.infer<typeof AppointmentCard>;

/** A queue shift occurrence to book: its date and its `shiftId` (the shift's start). */
export const QueueChoice = z.object({ date: Day, shiftId: WallTime }).meta({ id: 'QueueChoice' });

/**
 * Book (criteria 10–14): either `start` (a slot) or `queue`. `roomId` null: the server chooses the
 * first free room of the type (a queue booking takes none). `overbook`: book over a conflict, past
 * capacity, within the doctor's cap (needs `appointments.overbook`).
 */
export const CreateAppointmentRequest = z
  .object({
    id: z.uuid(),
    patientId: z.uuid(),
    branchId: z.uuid(),
    doctorId: z.uuid(),
    typeId: z.uuid(),
    start: Stamp.nullable(),
    queue: QueueChoice.nullable(),
    roomId: z.uuid().nullable(),
    note: z
      .string()
      .trim()
      .max(APPOINTMENT_RULES.noteMax)
      .refine((v) => !HIDDEN.test(v))
      .nullable(),
    source: BookingSource,
    overbook: z.boolean(),
    /** «موعد متابعة» of one's own visit (A-07 criterion 18), of the same patient. */
    followUpOfVisitId: z.uuid().optional(),
    /** «حجز من الخطة» (B-02a criterion 23): accepted treatments of the patient's dental plans. */
    planItemIds: z
      .array(z.uuid())
      .min(1)
      .max(APPOINTMENT_RULES.planItemsMax)
      .refine((all) => new Set(all).size === all.length)
      .optional(),
    /** Its own length, with `planItemIds` alone; absent: the type's. */
    durationMinutes: Minutes.optional(),
  })
  .superRefine((value, ctx) => {
    if ((value.start === null) === (value.queue === null)) {
      ctx.addIssue({ code: 'custom', path: ['start'] });
    }
    if (value.durationMinutes !== undefined && value.planItemIds === undefined) {
      ctx.addIssue({ code: 'custom', path: ['durationMinutes'] });
    }
  })
  .meta({ id: 'CreateAppointmentRequest' });
export type CreateAppointmentRequest = z.infer<typeof CreateAppointmentRequest>;

/** Free time of a doctor for a type in a branch, `from` to `to` (≤ 31 dates; reason `range`). */
export const FreeTimeQuery = z
  .object({
    branchId: z.uuid(),
    doctorId: z.uuid(),
    typeId: z.uuid(),
    from: Day,
    to: Day,
    /** A length of its own instead of the type's, for treatments of a plan (B-02-04). */
    durationMinutes: z.coerce
      .number()
      .int()
      .min(APPOINTMENT_RULES.minutesMin)
      .max(APPOINTMENT_RULES.minutesMax)
      .optional(),
    /** Taken starts too (`slots[].taken`); needs `appointments.overbook`. */
    includeTaken: z.stringbool().optional(),
  })
  .meta({ id: 'FreeTimeQuery' });

/** A shift of the day with the overbookings used in it and the doctor's cap (criterion 26). */
export const FreeTimeShift = z
  .object({
    shiftId: WallTime,
    start: WallTime,
    end: WallTime,
    mode: ShiftMode,
    overbookUsed: z.int().min(0),
    overbookLimit: z.int().min(0),
  })
  .meta({ id: 'FreeTimeShift' });

/** A start (criterion 8); `freeRoomIds` in the rooms' order; `taken` only with `includeTaken`. */
export const FreeSlot = z
  .object({
    start: Stamp,
    shiftId: WallTime,
    freeRoomIds: z.array(z.uuid()),
    taken: z.boolean().optional(),
  })
  .meta({ id: 'FreeSlot' });

/** A queue shift occurrence (criterion 9): numbers given so far and the next one's time. */
export const QueueOccurrence = z
  .object({
    shiftId: WallTime,
    date: Day,
    start: WallTime,
    end: WallTime,
    capacity: z.int().min(1),
    taken: z.int().min(0),
    nextNumber: z.int().min(1),
    nextExpectedAt: Stamp,
  })
  .meta({ id: 'QueueOccurrence' });

export const FreeTimeDay = z
  .object({
    date: Day,
    shifts: z.array(FreeTimeShift),
    slots: z.array(FreeSlot),
    queues: z.array(QueueOccurrence),
  })
  .meta({ id: 'FreeTimeDay' });
export type FreeTimeDay = z.infer<typeof FreeTimeDay>;

/** «يُحجز الآن من الإنترنت» (A-11a criterion 60): without a person; reception books over it. */
export const OnlineHold = z
  .object({
    doctorId: z.uuid(),
    startsAt: Stamp,
    /** The end of the time with its type's length; of a number, null. */
    endsAt: Stamp.nullable(),
    until: Stamp,
  })
  .meta({ id: 'OnlineHold' });
export type OnlineHold = z.infer<typeof OnlineHold>;

/**
 * `nextFreeDate`: when no date asked holds a free start, the first later date (within 31 days
 * after `to`) that does, else null. `earliest`: the first free slot start from now within 31 days.
 */
export const FreeTime = z
  .object({
    timeZone: z.string(),
    days: z.array(FreeTimeDay),
    nextFreeDate: Day.nullable(),
    earliest: Stamp.nullable(),
    /** Held online now, on the days asked (A-11a-04). */
    holds: z.array(OnlineHold),
  })
  .meta({ id: 'FreeTime' });
export type FreeTime = z.infer<typeof FreeTime>;

// ---------------------------------------------------------------------------------------------
// Routes. Access: `appointments.manage`; a doctor books their own calendar only (another doctor's
// id answers 404, OD-155); a branch-scoped role books in its branches only (403
// `branch_not_held`).

export const schedulingFreeTime = defineContract({
  operationId: 'schedulingFreeTime',
  method: 'GET',
  path: '/scheduling/free-time',
  summary: 'A doctor’s free slots and queue shifts for a type in a branch',
  // 400 `validation_failed` (`range`, a type the doctor does not offer); 403 for `includeTaken`
  // without `appointments.overbook`.
  request: { query: FreeTimeQuery },
  responses: { 200: FreeTime, 404: ErrorEnvelope },
});

export const appointmentsCreate = defineContract({
  operationId: 'appointmentsCreate',
  method: 'POST',
  path: '/appointments',
  summary: 'Book a slot or the next queue number for a chart',
  // 201 for a new booking and for a replay of the same id and body. 409 `slot_taken`,
  // `outside_hours`, `shift_full`, `overbook_limit`, `appointment_id_taken`; 404 a chart the
  // member may not see. With `followUpOfVisitId`: 404 a visit the member may not read, 403
  // `forbidden` another doctor's, 400 `validation_failed` (`follow_up_patient`) another chart's. With
  // `planItemIds` (B-02-04): 409 `item_not_accepted`, `item_booked` with `itemIds`, 403 `forbidden`
  // without `dental.plans.view` or `.accept` in the plan's branch, 400 `plan_patient` for another patient's.
  request: { body: CreateAppointmentRequest },
  responses: { 201: AppointmentCard, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
