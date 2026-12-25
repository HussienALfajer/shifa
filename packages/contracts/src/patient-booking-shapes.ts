// An appointment as its patient reads it (spec A-11a criteria 24, 27, 36 to 39, 53, 59; the screen
// contract's `MyAppointment`; slice A-11a-04). No medical content, no file number, no member's id, and
// nothing about a similar chart.
import { z } from 'zod';
import { DeclineReason } from './appointment-status.ts';
import { PersonName, PersonRelation } from './patient-account.ts';
import { Fee, GeoPin, MedicalSpecialty, PublicDay } from './public-shapes.ts';
import { WallTime } from './shift-mode.ts';

const Stamp = z.iso.datetime();

export const PATIENT_BOOKING_RULES = {
  /** Active bookings of one person in a clinic, and of an account in all. */
  personInClinic: 3,
  account: 10,
  moves: 3,
  /** A request is answered within this, and this long before the time (criterion 22). */
  decideHours: 24,
  decideBeforeHours: 2,
  /** Of a number: at least this long, whatever is left (criterion 64). */
  queueDecideMinutes: 30,
  /** «احضر قبل 10 دقائق». */
  arriveMinutes: 10,
  bookerNameMax: 120,
} as const;

/** `address`: of the clinic's page; null while none is published. */
export const BookingClinic = z
  .object({ name: z.string(), address: z.string().nullable(), phone: z.string().nullable() })
  .meta({ id: 'BookingClinic' });
export const BookingBranch = z
  .object({
    slug: z.string().nullable(),
    name: z.string(),
    address: z.string().nullable(),
    landmark: z.string().nullable(),
    phone: z.string().nullable(),
    pin: GeoPin.nullable(),
    timeZone: z.string(),
  })
  .meta({ id: 'BookingBranch' });
/** `slug`: of the doctor's page; null once they are not listed. */
export const MyDoctor = z
  .object({
    slug: z.string().nullable(),
    name: z.string(),
    specialty: MedicalSpecialty.nullable(),
  })
  .meta({ id: 'MyDoctor' });
export const BookingType = z
  .object({ id: z.uuid(), name: z.string(), minutes: z.int().min(1) })
  .meta({ id: 'BookingType' });
export const BookingQueue = z
  .object({
    date: PublicDay,
    shiftId: WallTime,
    /** In the review it is what the next booking takes; after it, the one given. */
    number: z.int().min(1),
    expectedAt: Stamp,
  })
  .meta({ id: 'BookingQueue' });
export type BookingQueue = z.infer<typeof BookingQueue>;

export const MyPerson = z
  .object({
    /** Null of a booking this account did not make. */
    id: z.uuid().nullable(),
    name: PersonName,
    relation: PersonRelation,
  })
  .meta({ id: 'MyPerson' });

/** `past`: over, whatever became of it. `moved_by_clinic`: active, at another time than was booked. */
export const MyAppointmentState = z
  .enum([
    'confirmed',
    'waiting_approval',
    'declined',
    'unanswered',
    'cancelled',
    'moved_by_clinic',
    'past',
  ])
  .meta({ id: 'MyAppointmentState' });
export type MyAppointmentState = z.infer<typeof MyAppointmentState>;

export const MyMoveState = z
  .enum(['waiting', 'declined', 'unanswered'])
  .meta({ id: 'MyMoveState' });
/** A move asked for; the appointment keeps its own time (criterion 37). */
export const MyMove = z
  .object({
    state: MyMoveState,
    startsAt: Stamp,
    decideBy: Stamp,
    reason: DeclineReason.nullable(),
  })
  .meta({ id: 'MyMove' });

export const MyAppointmentAct = z
  .enum(['move', 'cancel', 'rebook', 'call'])
  .meta({ id: 'MyAppointmentAct' });
export type MyAppointmentAct = z.infer<typeof MyAppointmentAct>;

export const EndedBy = z.enum(['patient', 'clinic', 'system']).meta({ id: 'EndedBy' });

export const MyAppointment = z
  .object({
    id: z.uuid(),
    person: MyPerson,
    clinic: BookingClinic,
    branch: BookingBranch,
    doctor: MyDoctor,
    type: BookingType,
    /** The time, or a number's expected time. */
    startsAt: Stamp,
    queue: BookingQueue.nullable(),
    /** As it was shown at booking; the final one is the clinic's. */
    fee: Fee,
    state: MyAppointmentState,
    /** Who cancelled; null of one that was not. */
    endedBy: EndedBy.nullable(),
    move: MyMove.nullable(),
    /** Until when the clinic answers a request; null of one that waits for nothing. */
    decideBy: Stamp.nullable(),
    reason: DeclineReason.nullable(),
    /** Until when the patient changes a time online; null of a number: until it is called. */
    changeUntil: Stamp.nullable(),
    movesLeft: z.int().min(0),
    bring: z.string().nullable(),
    allowed: z.array(MyAppointmentAct),
    /** Sent back with a change (409 `stale`). */
    updatedAt: Stamp,
  })
  .meta({ id: 'MyAppointment' });
export type MyAppointment = z.infer<typeof MyAppointment>;
