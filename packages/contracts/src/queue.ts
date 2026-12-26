// The queue and reception day (spec A-05 criteria 1–4, 7, 13, 27, 31, 32, 36, 39; slice A-05-02;
// the screen contract's rows owned by A-05-02 in docs/specs/scheduling/A-05-screen-contract.md):
// each doctor's queue of today's shift occurrence (`GET /queue/today`), the search of today's
// patients (`POST /queue/search`, the text in the body), a doctor's list for print, arrival «حضر»
// (also the undo of a no-show), the manual no-show, and the reception device's registration.
// Every queue write takes a `commandId` (client UUID, the idempotency key: a repeat answers the
// state now) and the device's own time; the device comes from the session (`POST /devices`), and a
// body naming another device is refused 403 `device_mismatch`. A-05-13 (OD-180): a session with no
// device bound is refused 403 `device_required` on every queue write, except a doctor's own queue
// («دوري»). Later slices add their fields
// (order and marks A-05-03; calls, room, delay, expected times A-05-04; screens A-05-06; tickets
// A-05-07): fields they own are null or empty here. Keys only, never Arabic text: labels come
// from i18n on the client.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { QueueCard, QueueDoctor, QueueEntry, QueueOccurrenceInfo } from './queue-card.ts';
import { QueueTicketLabel } from './queue-settings.ts';
import { Ticket } from './queue-tickets.ts';
import { CallResult, ScreenVoice, SoundState } from './voice-sound.ts';

export * from './queue-card.ts';
export * from './queue-tickets.ts';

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
  .object({
    number: z.int().min(1),
    label: z.string(),
    at: Stamp,
    /** What this screen did with it (A-10-03); null: it has not said. */
    result: CallResult.nullable(),
  })
  .meta({ id: 'QueueScreenCall' });
export type QueueScreenCall = z.infer<typeof QueueScreenCall>;

/** A paired waiting-room screen of the branch (A-05-06; empty before). */
export const QueueScreenStatus = z
  .object({
    id: z.uuid(),
    name: z.string(),
    status: QueueScreenState,
    lastSeenAt: Stamp.nullable(),
    lastCall: QueueScreenCall.nullable(),
    sound: SoundState,
  })
  .meta({ id: 'QueueScreenStatus' });
export type QueueScreenStatus = z.infer<typeof QueueScreenStatus>;

/** Calling by voice in the branch as the board shows it (A-10-03). */
export const QueueTodayVoice = z
  .object({
    /** False without the entitlement `queue.voice` as well. */
    enabled: z.boolean(),
    mutedUntil: Stamp.nullable(),
    mutedByName: z.string().nullable(),
    /** The reception's own window. */
    windowSound: SoundState,
    /** What that window needs to speak; null while voice is off. */
    window: ScreenVoice.nullable(),
  })
  .meta({ id: 'QueueTodayVoice' });
export type QueueTodayVoice = z.infer<typeof QueueTodayVoice>;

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
    /** The branch's ticket-label setting: the reception's tier-1 window follows it (A-05-16). */
    ticketLabel: QueueTicketLabel,
    voice: QueueTodayVoice,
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

/** The entry after the move and its card redrawn. */
export const QueueMoveResult = z
  .object({ entry: QueueEntry, card: QueueCard })
  .meta({ id: 'QueueMoveResult' });
export type QueueMoveResult = z.infer<typeof QueueMoveResult>;

/** An arrival's answer: the move's, with the ticket to print (A-05-07, criterion 14). */
export const QueueArriveResult = QueueMoveResult.extend({ ticket: Ticket }).meta({
  id: 'QueueArriveResult',
});
export type QueueArriveResult = z.infer<typeof QueueArriveResult>;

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
  // `command_id_taken`; 403 `device_mismatch`, `device_required`.
  request: { params: QueueAppointmentParams, body: QueueCommandRequest },
  responses: { 200: QueueArriveResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const queueNoShow = defineContract({
  operationId: 'queueNoShow',
  method: 'POST',
  path: '/appointments/:id/no-show',
  summary: 'Mark a booked, confirmed or waiting appointment of today as a no-show',
  // 409 `invalid_transition`, `not_today`, `visit_written` (sent back to waiting after the doctor
  // wrote), `command_id_taken`; 403 `device_mismatch`, `device_required`.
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
