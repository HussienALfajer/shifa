// The queue and reception day (spec A-05 criteria 1–4, 7, 13, 27, 31, 32, 36, 39; slice A-05-02;
// the screen contract's rows owned by A-05-02 in docs/specs/scheduling/A-05-screen-contract.md):
// each doctor's queue of today's shift occurrence (`GET /queue/today`), the search of today's
// patients (`POST /queue/search`, the text in the body), a doctor's list for print, arrival «حضر»
// (also the undo of a no-show), the manual no-show, and the reception device's registration.
// Every queue write takes a `commandId` (client UUID, the idempotency key: a repeat answers the
// state now) and the device's own time; the device comes from the session (`POST /devices`), and a
// body naming another device is refused 403 `device_mismatch`. Later slices add their fields
// (order and marks A-05-03; calls, room, delay, expected times A-05-04; screens A-05-06; tickets
// A-05-07): fields they own are null or empty here. Keys only, never Arabic text: labels come
// from i18n on the client.
import { z } from 'zod';
import { AppointmentSource, AppointmentStatus } from './appointment-status.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { ShiftMode } from './schedules.ts';

const Stamp = z.iso.datetime();
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
/** Control, format and line-separator characters (NUL, bidi overrides): never in a label. */
const HIDDEN = /[\p{C}\p{Zl}\p{Zp}]/u;

export const QUEUE_RULES = {
  /** «حضر» stays open this long after the shift's end; then the automatic no-show (criteria 3, 4). */
  arrivalGraceMinutes: 60,
  /** Later than this after the slot: placed by arrival and marked late (criterion 5). */
  lateAfterMinutes: 10,
  /** The search's name text: at least this many letters (else 400 `too_short`). */
  searchMin: 2,
  searchPhoneDigitsMin: 4,
  searchMax: 60,
  searchItemsMax: 10,
  /** «لم يحضروا بعد» names this many on a card, with their count. */
  notArrivedShown: 5,
  deviceLabelMax: 40,
} as const;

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
    calledAt: Stamp.nullable(),
    inRoomSince: Stamp.nullable(),
    expectedAt: Stamp.nullable(),
    ahead: z.int().min(0).nullable(),
    marks: z.array(QueueMark),
    emergencyReason: EmergencyReason.nullable(),
    recallCount: z.int().min(0),
    noShowBy: NoShowBy.nullable(),
    noShowAt: Stamp.nullable(),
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

/** «تأخير» keys (spec gap 1; A-05-04). */
export const QueueDelayReason = z
  .enum(['late_start', 'emergency_case', 'long_procedure', 'other'])
  .meta({ id: 'QueueDelayReason' });

/** The doctor's delay (criterion 12; A-05-04): minutes, or `started`. */
export const QueueDelay = z
  .object({
    minutes: z.int().min(5).max(180).nullable(),
    started: z.boolean(),
    reason: QueueDelayReason.nullable(),
    recordedByName: z.string().nullable(),
    recordedAt: Stamp,
  })
  .meta({ id: 'QueueDelay' });

export const QueueLastCall = z
  .object({ number: z.int().min(1), at: Stamp, deviceLabel: z.string().nullable() })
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

/** The day summary line (improvement 2); `avgWaitMinutes` null before anyone was called. */
export const QueueSummary = z
  .object({
    waiting: z.int().min(0),
    inRoom: z.int().min(0),
    done: z.int().min(0),
    noShow: z.int().min(0),
    avgWaitMinutes: z.int().min(0).nullable(),
  })
  .meta({ id: 'QueueSummary' });
export type QueueSummary = z.infer<typeof QueueSummary>;

export const QueueScreenState = z
  .enum(['online', 'polling', 'offline'])
  .meta({ id: 'QueueScreenState' });

export const QueueScreenCall = z
  .object({ number: z.int().min(1), label: z.string(), at: Stamp })
  .meta({ id: 'QueueScreenCall' });

/** A paired waiting-room screen of the branch (A-05-06; empty before). */
export const QueueScreenStatus = z
  .object({
    id: z.uuid(),
    name: z.string(),
    status: QueueScreenState,
    lastSeenAt: Stamp.nullable(),
    lastCall: QueueScreenCall.nullable(),
  })
  .meta({ id: 'QueueScreenStatus' });

/** «الدور اليوم»: the branch's cards of today in its zone. */
export const QueueToday = z
  .object({
    timeZone: z.string(),
    date: z.string().regex(DATE),
    now: Stamp,
    hasShiftsToday: z.boolean(),
    cards: z.array(QueueCard),
    summary: QueueSummary,
    screens: z.array(QueueScreenStatus),
  })
  .meta({ id: 'QueueToday' });
export type QueueToday = z.infer<typeof QueueToday>;

export const QueueTodayQuery = z.object({ branchId: z.uuid() }).meta({ id: 'QueueTodayQuery' });

/** Name words, the last phone digits (≥ 4) or a file number; in the body only (privacy). */
export const QueueSearchRequest = z
  .strictObject({
    branchId: z.uuid(),
    text: z
      .string()
      .trim()
      .min(1)
      .max(QUEUE_RULES.searchMax)
      .refine((v) => !HIDDEN.test(v)),
  })
  .meta({ id: 'QueueSearchRequest' });
export type QueueSearchRequest = z.infer<typeof QueueSearchRequest>;

export const QueueSearchActions = z
  .object({ arrive: z.boolean() })
  .meta({ id: 'QueueSearchActions' });

/** A found appointment of today with its doctor and the phone masked but the matched digits. */
export const QueueSearchItem = QueueEntry.extend({
  doctor: QueueDoctor,
  phoneMasked: z.string().nullable(),
  actions: QueueSearchActions,
}).meta({ id: 'QueueSearchItem' });
export type QueueSearchItem = z.infer<typeof QueueSearchItem>;

export const QueueSearchResult = z
  .object({ items: z.array(QueueSearchItem) })
  .meta({ id: 'QueueSearchResult' });
export type QueueSearchResult = z.infer<typeof QueueSearchResult>;

export const QueueIdParams = z.object({ queueId: z.uuid() }).meta({ id: 'QueueIdParams' });

/** A doctor's list of the occurrence for print: every status, by order then time. */
export const QueueList = z
  .object({
    queueId: z.uuid(),
    timeZone: z.string(),
    doctor: QueueDoctor,
    occurrence: QueueOccurrenceInfo,
    entries: z.array(QueueEntry),
  })
  .meta({ id: 'QueueList' });
export type QueueList = z.infer<typeof QueueList>;

/**
 * A queue write's envelope: `commandId` the idempotency key (offline: the outbox's command id),
 * `deviceTime` the device's clock, `deviceId` only to check it is the session's device.
 */
export const QueueCommandRequest = z
  .strictObject({
    commandId: z.uuid(),
    deviceTime: Stamp,
    deviceId: z.uuid().optional(),
  })
  .meta({ id: 'QueueCommandRequest' });
export type QueueCommandRequest = z.infer<typeof QueueCommandRequest>;

/** The entry after the move and its card redrawn (A-05-07 adds the ticket). */
export const QueueMoveResult = z
  .object({ entry: QueueEntry, card: QueueCard })
  .meta({ id: 'QueueMoveResult' });
export type QueueMoveResult = z.infer<typeof QueueMoveResult>;

export const QueueAppointmentParams = z
  .object({ id: z.uuid() })
  .meta({ id: 'QueueAppointmentParams' });

/**
 * A reception device (criterion 27): `label` as reception names it («استقبال-1»), unique in the
 * clinic; `deviceId` binds a device this member registered before to this session instead.
 */
export const RegisterDeviceRequest = z
  .strictObject({
    label: z
      .string()
      .trim()
      .min(1)
      .max(QUEUE_RULES.deviceLabelMax)
      .refine((v) => !HIDDEN.test(v)),
    deviceId: z.uuid().optional(),
  })
  .meta({ id: 'RegisterDeviceRequest' });
export type RegisterDeviceRequest = z.infer<typeof RegisterDeviceRequest>;

export const DeviceRef = z
  .object({ deviceId: z.uuid(), label: z.string() })
  .meta({ id: 'DeviceRef' });
export type DeviceRef = z.infer<typeof DeviceRef>;

// ---------------------------------------------------------------------------------------------
// Routes. Reads: `queue.view` (a doctor their own card only; the accountant and a support session
// read). Writes: `queue.manage` in the appointment's branch (a doctor their own; 403
// `branch_not_held` in another branch). A branch the member does not read answers 404.

export const queueToday = defineContract({
  operationId: 'queueToday',
  method: 'GET',
  path: '/queue/today',
  summary: 'Today’s queue of each doctor in a branch, with the day summary',
  request: { query: QueueTodayQuery },
  responses: { 200: QueueToday, 404: ErrorEnvelope },
});

export const queueSearch = defineContract({
  operationId: 'queueSearch',
  method: 'POST',
  path: '/queue/search',
  summary: 'Find today’s appointments of a branch by name, last phone digits or file number',
  // 400 `validation_failed` (`too_short`: digits under four).
  request: { body: QueueSearchRequest },
  responses: { 200: QueueSearchResult, 404: ErrorEnvelope },
});

export const queueList = defineContract({
  operationId: 'queueList',
  method: 'GET',
  path: '/queue/:queueId/list',
  summary: 'A doctor’s list of today’s occurrence, for print',
  request: { params: QueueIdParams },
  responses: { 200: QueueList, 404: ErrorEnvelope },
});

export const queueArrive = defineContract({
  operationId: 'queueArrive',
  method: 'POST',
  path: '/appointments/:id/arrive',
  summary: 'Record the patient’s arrival («حضر»), or undo a no-show the same day',
  // 409 `invalid_transition` (with `status`), `not_today`, `outside_arrival_window`,
  // `command_id_taken`; 403 `device_mismatch`.
  request: { params: QueueAppointmentParams, body: QueueCommandRequest },
  responses: { 200: QueueMoveResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const queueNoShow = defineContract({
  operationId: 'queueNoShow',
  method: 'POST',
  path: '/appointments/:id/no-show',
  summary: 'Mark a booked or confirmed appointment of today as a no-show',
  // 409 `invalid_transition`, `not_today`, `command_id_taken`; 403 `device_mismatch`.
  request: { params: QueueAppointmentParams, body: QueueCommandRequest },
  responses: { 200: QueueMoveResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const devicesRegister = defineContract({
  operationId: 'devicesRegister',
  method: 'POST',
  path: '/devices',
  summary: 'Register this reception device (or bind one registered before) to the session',
  // 409 `label_taken`; 403 `device_mismatch` (a device of another member or revoked).
  request: { body: RegisterDeviceRequest },
  responses: { 201: DeviceRef, 409: ErrorEnvelope },
});
