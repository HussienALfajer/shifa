// A doctor's queue card and its entries (spec A-05 criteria 5–8, 31; the screen contract's
// `QueueEntry` and `QueueCard`), apart from the routes in queue.ts so the error envelope can carry
// the fresh card with 409 `stale` (A-05-03) without importing a module that imports errors.ts.
// Keys only, never Arabic text: labels come from i18n on the client.
import { z } from 'zod';
import {
  AppointmentReply,
  AppointmentSource,
  AppointmentStatus,
  ConfirmedVia,
  WaitingApproval,
} from './appointment-status.ts';
import { QueueEntryInvoice } from './billing-invoices.ts';
import { QueueEntryVisit } from './clinical-shapes.ts';
import { ShiftMode } from './shift-mode.ts';
import { CallConfirm } from './voice-sound.ts';

const Stamp = z.iso.datetime();
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Why a waiting patient is marked (criteria 5–8, 31). */
export const QueueMark = z
  .enum(['emergency', 'walk_in', 'late_arrival', 'over_capacity', 'passed_number', 'manual_order'])
  .meta({ id: 'QueueMark' });
export type QueueMark = z.infer<typeof QueueMark>;

/** «ألم», «إصابة», «نزيف», «أخرى» (criterion 8; A-05-03). */
export const EmergencyReason = z
  .enum(['pain', 'trauma', 'bleeding', 'other'])
  .meta({ id: 'EmergencyReason' });
export type EmergencyReason = z.infer<typeof EmergencyReason>;

/** Who made a no-show: reception by hand or the system an hour after the shift (criterion 4). */
export const NoShowBy = z.enum(['manual', 'system']).meta({ id: 'NoShowBy' });
export type NoShowBy = z.infer<typeof NoShowBy>;

/** The chart as a queue row names it; `ageYears` null without a known birth date. */
export const QueueEntryPatient = z
  .object({
    id: z.uuid(),
    displayName: z.string(),
    fileNumber: z.int().min(1),
    ageYears: z.int().min(0).nullable(),
    noShowCount: z.int().min(0),
  })
  .meta({ id: 'QueueEntryPatient' });

export const QueueEntryType = z
  .object({ id: z.uuid(), name: z.string() })
  .meta({ id: 'QueueEntryType' });

export const ArrivedBy = z.enum(['staff', 'patient']).meta({ id: 'ArrivedBy' });
export type ArrivedBy = z.infer<typeof ArrivedBy>;

/**
 * One appointment in a queue. `ticketNumber`: the queue number of a queue shift, or for a slot
 * the number taken at arrival (null before). `slotStart` null in a queue shift. `ahead` and
 * `expectedAt` only while waiting (`expectedAt` from A-05-04). `noShowBy` and `noShowAt` only for
 * a no-show. `recallCount` counts recalls while in the room (A-05-04).
 */
export const QueueEntry = z
  .object({
    appointmentId: z.uuid(),
    ticketNumber: z.int().min(1).nullable(),
    status: AppointmentStatus,
    source: AppointmentSource,
    patient: QueueEntryPatient,
    type: QueueEntryType,
    slotStart: Stamp.nullable(),
    arrivedAt: Stamp.nullable(),
    /** A-11b-04: `patient`: «سجّل وصوله بنفسه»; null before the arrival. */
    arrivedBy: ArrivedBy.nullable(),
    calledAt: Stamp.nullable(),
    inRoomSince: Stamp.nullable(),
    expectedAt: Stamp.nullable(),
    ahead: z.int().min(0).nullable(),
    marks: z.array(QueueMark),
    emergencyReason: EmergencyReason.nullable(),
    recallCount: z.int().min(0),
    noShowBy: NoShowBy.nullable(),
    noShowAt: Stamp.nullable(),
    /** A-09-04: the patient's answer that waits for a person, and how the time was confirmed. */
    reply: AppointmentReply.nullable(),
    confirmedVia: ConfirmedVia.nullable(),
    /** A-11a-04: waits for the clinic, so it cannot be checked in; null: it stands. */
    approval: WaitingApproval.nullable(),
    /**
     * The appointment's latest invoice that is not voided (A-06-04b), or null; absent for a
     * member without `billing.view` in the branch.
     */
    invoice: QueueEntryInvoice.nullable().optional(),
    /** All of them that are not voided, oldest first: one for each currency (B-02-07). As `invoice`. */
    invoices: z.array(QueueEntryInvoice).optional(),
    /**
     * The appointment's visit (A-07-02), or null before it goes into the room; absent for a
     * member with neither `clinical.notes.view` nor `clinical.intake.write` in the branch.
     */
    visit: QueueEntryVisit.nullable().optional(),
    /**
     * A-11a-05: the chart an online booking made looks like another one and nobody has said yet;
     * only `true`, and only for who answers requests (`booking.requests.decide`) in the branch.
     */
    similar: z.literal(true).optional(),
  })
  .meta({ id: 'QueueEntry' });
export type QueueEntry = z.infer<typeof QueueEntry>;

export const QueueDoctor = z
  .object({ memberId: z.uuid(), name: z.string() })
  .meta({ id: 'QueueDoctor' });

/** The shift occurrence: its instants, mode, a queue shift's capacity and numbers taken. */
export const QueueOccurrenceInfo = z
  .object({
    date: z.string().regex(DATE),
    start: Stamp,
    end: Stamp,
    mode: ShiftMode,
    capacity: z.int().min(1).nullable(),
    taken: z.int().min(0),
  })
  .meta({ id: 'QueueOccurrenceInfo' });

/** Where the room comes from (criterion 10; A-05-04). */
export const QueueRoomSource = z
  .enum(['appointment', 'day', 'default'])
  .meta({ id: 'QueueRoomSource' });

export const QueueRoom = z
  .object({ id: z.uuid(), name: z.string(), source: QueueRoomSource })
  .meta({ id: 'QueueRoom' });
export type QueueRoom = z.infer<typeof QueueRoom>;

/** «تأخير» keys (spec gap 1; A-05-04). */
export const QueueDelayReason = z
  .enum(['late_start', 'emergency_case', 'long_procedure', 'other'])
  .meta({ id: 'QueueDelayReason' });

/**
 * How the delay's messages stand (A-09-03): `sent` left by themselves, of `total` people told;
 * `manual` wait for a member, `call` must be called.
 */
export const QueueDelayTold = z
  .object({
    sent: z.int().min(0),
    total: z.int().min(0),
    manual: z.int().min(0),
    call: z.int().min(0),
  })
  .meta({ id: 'QueueDelayTold' });
export type QueueDelayTold = z.infer<typeof QueueDelayTold>;

/** The doctor's delay (criterion 12; A-05-04): minutes, or `started`. */
export const QueueDelay = z
  .object({
    minutes: z.int().min(5).max(180).nullable(),
    started: z.boolean(),
    reason: QueueDelayReason.nullable(),
    recordedByName: z.string().nullable(),
    recordedAt: Stamp,
    /** Null when nobody was told of this delay. */
    told: QueueDelayTold.nullable(),
  })
  .meta({ id: 'QueueDelay' });
export type QueueDelay = z.infer<typeof QueueDelay>;

/**
 * A call into the room (criterion 9; A-05-04): the number, where to go (`label`: the room's name,
 * else the doctor's, criterion 10), when, whether it repeats the call (`recall`), and the device
 * that made it (null: none registered). No patient name.
 */
export const QueueCall = z
  .object({
    callId: z.uuid(),
    queueId: z.uuid(),
    ticketNumber: z.int().min(1),
    label: z.string(),
    at: Stamp,
    recall: z.boolean(),
    byDeviceLabel: z.string().nullable(),
  })
  .meta({ id: 'QueueCall' });
export type QueueCall = z.infer<typeof QueueCall>;

/**
 * The occurrence's last call. `phraseKey` is the destination said, for the reception's own window
 * (null: none). `confirm` (A-10-03) says whether the patient in the room was heard called; null
 * where the branch does not call by voice, or nobody is in the room.
 */
export const QueueLastCall = z
  .object({
    callId: z.uuid(),
    number: z.int().min(1),
    at: Stamp,
    deviceLabel: z.string().nullable(),
    phraseKey: z.string().nullable(),
    confirm: CallConfirm.nullable(),
  })
  .meta({ id: 'QueueLastCall' });

/** The doctor's next occurrence today after the card's, with its bookings. */
export const QueueNextOccurrence = z
  .object({ start: Stamp, end: Stamp, mode: ShiftMode, bookedCount: z.int().min(0) })
  .meta({ id: 'QueueNextOccurrence' });

/** `before` the start, `live` until the end, `ended` after it. */
export const QueueCardState = z.enum(['before', 'live', 'ended']).meta({ id: 'QueueCardState' });

export const QueueCounts = z
  .object({ waiting: z.int().min(0), done: z.int().min(0), noShow: z.int().min(0) })
  .meta({ id: 'QueueCounts' });

/**
 * One doctor's occurrence today (criterion 31). `queueId` names the occurrence (stable for the
 * day). `waiting` in the server's order; `notArrived` the first five booked and confirmed by time
 * or number, with their count; `exits` the occurrence's no-shows; `autoNoShowAt` its end + 1 h;
 * `version` changes with every write to the occurrence.
 */
export const QueueCard = z
  .object({
    queueId: z.uuid(),
    doctor: QueueDoctor,
    occurrence: QueueOccurrenceInfo,
    room: QueueRoom.nullable(),
    state: QueueCardState,
    delay: QueueDelay.nullable(),
    inRoom: QueueEntry.nullable(),
    waiting: z.array(QueueEntry),
    notArrived: z.array(QueueEntry),
    notArrivedCount: z.int().min(0),
    exits: z.array(QueueEntry),
    counts: QueueCounts,
    lastCall: QueueLastCall.nullable(),
    nextOccurrence: QueueNextOccurrence.nullable(),
    autoNoShowAt: Stamp,
    version: z.int().min(0),
  })
  .meta({ id: 'QueueCard' });
export type QueueCard = z.infer<typeof QueueCard>;
