// Calls, the room, the delay and «دوري» (spec A-05 criteria 2, 9–12, 30, 31, 33–35, 43; SCH-22,
// SCH-24, SCH-25; slice A-05-04; the screen contract's rows «التالي», Undo «التالي», Recall, Call a
// patient now, Back to waiting, Delay, Room for the day, Reopen a done visit and «دوري»):
// * «التالي» (`POST /queue/:queueId/next`): in one transaction the patient in the room is done and
//   the first waiting is called into the room; with nobody waiting it only ends the visit (`call`
//   null, «إنهاء الحالي»). A press decided on an older card (`expectVersion`) after another device
//   called answers 409 `already_called` with the card and that call (G5); without `expectVersion`
//   (an offline command) each press calls the next waiting patient.
// * Undo within 8 s while nothing else changed (I8); recall (the bell) at most every 10 s (G24);
//   a specific waiting patient called now; the patient in the room back to waiting (first, G14);
//   a done visit reopened the same day (criterion 2).
// * The delay of an occurrence: minutes (5–180) or «بدأ» with a reason key (G1), cleared by DELETE;
//   the room for the day (G3).
// * «دوري»: the doctor's own card in the branch (G13, G15).
// Every write takes the queue write's envelope (`commandId`, `deviceTime`). Keys only, never
// Arabic text: labels come from i18n on the client.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { DelayAudience, DelayTold } from './messaging-events.ts';
import { QueueCommandRequest, QueueIdParams, QueueMoveResult } from './queue.ts';
import {
  QueueCall,
  QueueCard,
  QueueDelayReason,
  QueueEntry,
  QueueNextOccurrence,
} from './queue-card.ts';
import { QueueEntryParams } from './queue-order.ts';

export const QUEUE_CALL_RULES = {
  /** «تراجع» on the Toast of «التالي» stays open this long (I8). */
  undoSeconds: 8,
  /** A recall waits this long after the occurrence's last call (G24). */
  recallGapSeconds: 10,
  delayMinMinutes: 5,
  delayMaxMinutes: 180,
  /** The doctor's pace: the average room time of the last visits done in the last days (11). */
  paceVisits: 20,
  paceDays: 30,
} as const;

/** «التالي»: `expectVersion` the card's version the press was decided on (optional offline). */
export const QueueNextRequest = QueueCommandRequest.extend({
  expectVersion: z.int().min(0).optional(),
}).meta({ id: 'QueueNextRequest' });
export type QueueNextRequest = z.infer<typeof QueueNextRequest>;

/** The card after the call, the call (null: «إنهاء الحالي»), the entry that left the room. */
export const QueueCallResult = z
  .object({ card: QueueCard, call: QueueCall.nullable(), done: QueueEntry.nullable() })
  .meta({ id: 'QueueCallResult' });
export type QueueCallResult = z.infer<typeof QueueCallResult>;

export const QueueRecallResult = z
  .object({ card: QueueCard, call: QueueCall })
  .meta({ id: 'QueueRecallResult' });
export type QueueRecallResult = z.infer<typeof QueueRecallResult>;

export const QueueCardResult = z.object({ card: QueueCard }).meta({ id: 'QueueCardResult' });
export type QueueCardResult = z.infer<typeof QueueCardResult>;

export const QueueCallParams = z.object({ callId: z.uuid() }).meta({ id: 'QueueCallParams' });

/** A specific waiting patient called now, decided on the card's `version` (409 `stale`). */
export const QueueCallEntryRequest = QueueCommandRequest.extend({
  expectVersion: z.int().min(0),
}).meta({ id: 'QueueCallEntryRequest' });
export type QueueCallEntryRequest = z.infer<typeof QueueCallEntryRequest>;

/** Minutes late (5–180) with a reason, or `started: true` («بدأ»); never both. */
export const QueueDelayRequest = QueueCommandRequest.extend({
  minutes: z
    .int()
    .min(QUEUE_CALL_RULES.delayMinMinutes)
    .max(QUEUE_CALL_RULES.delayMaxMinutes)
    .optional(),
  started: z.literal(true).optional(),
  reason: QueueDelayReason.optional(),
  /** Tell who is booked and has not arrived (A-09-03; `messages.send`); of minutes only. */
  notify: z.boolean().optional(),
})
  .refine((v) => (v.minutes === undefined) !== (v.started === undefined), {
    path: ['minutes'],
  })
  .refine((v) => v.notify !== true || v.minutes !== undefined, { path: ['notify'] })
  .meta({ id: 'QueueDelayRequest' });
export type QueueDelayRequest = z.infer<typeof QueueDelayRequest>;

/** `notify` tells those whom the delay's message reached, and nobody else (A-09-03). */
export const QueueDelayClearRequest = QueueCommandRequest.extend({
  notify: z.boolean().optional(),
}).meta({ id: 'QueueDelayClearRequest' });
export type QueueDelayClearRequest = z.infer<typeof QueueDelayClearRequest>;

export const DelayAudienceRequest = z
  .strictObject({
    minutes: z.int().min(QUEUE_CALL_RULES.delayMinMinutes).max(QUEUE_CALL_RULES.delayMaxMinutes),
  })
  .meta({ id: 'DelayAudienceRequest' });
export type DelayAudienceRequest = z.infer<typeof DelayAudienceRequest>;

/**
 * The card with every `expectedAt` moved, and how many waiting patients it moved. `told`: what
 * `notify` began; null without it, or while the clinic's delay messages are off.
 */
export const QueueDelayResult = z
  .object({ card: QueueCard, affectedCount: z.int().min(0), told: DelayTold.nullable() })
  .meta({ id: 'QueueDelayResult' });
export type QueueDelayResult = z.infer<typeof QueueDelayResult>;

/** The doctor's room for the day (null: back to the default room). */
export const QueueRoomRequest = QueueCommandRequest.extend({
  roomId: z.uuid().nullable(),
}).meta({ id: 'QueueRoomRequest' });
export type QueueRoomRequest = z.infer<typeof QueueRoomRequest>;

export const QueueMineQuery = z
  .object({ branchId: z.uuid().optional() })
  .meta({ id: 'QueueMineQuery' });

/**
 * «دوري»: the doctor's card of today (null without a shift today) and the next occurrence today
 * after now that is not the card's («فترتك التالية 17:00»).
 */
export const QueueMine = z
  .object({
    timeZone: z.string(),
    now: z.iso.datetime(),
    card: QueueCard.nullable(),
    nextOccurrence: QueueNextOccurrence.nullable(),
    /**
     * «بانتظار التوقيع» (A-07-07): the member's written drafts older than the clinic's setting, and
     * the addenda of others on their visits they have not opened; null for who writes no notes.
     */
    unsignedCount: z.int().min(0).nullable(),
    newAddendaCount: z.int().min(0).nullable(),
  })
  .meta({ id: 'QueueMine' });
export type QueueMine = z.infer<typeof QueueMine>;

// ---------------------------------------------------------------------------------------------
// Routes. Calls: `queue.call` (a doctor their own queue; another doctor's answers 404, OD-155).
// The delay and the room: `queue.manage` (a doctor their own). A role held in another branch only
// answers 403 `branch_not_held`. Every write: 409 `command_id_taken`, 403 `device_mismatch`,
// `device_required` (no device bound; a doctor's own queue is exempt, OD-180).

export const queueNext = defineContract({
  operationId: 'queueNext',
  method: 'POST',
  path: '/queue/:queueId/next',
  summary: 'Finish the patient in the room and call the first waiting one («التالي»)',
  // 409 `already_called` (with `card` and `call`), `nobody_waiting`, `occurrence_not_live`.
  request: { params: QueueIdParams, body: QueueNextRequest },
  responses: { 200: QueueCallResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const queueCallUndo = defineContract({
  operationId: 'queueCallUndo',
  method: 'POST',
  path: '/queue/calls/:callId/undo',
  summary: 'Undo «التالي» within 8 seconds while nothing else changed',
  // 409 `undo_expired`.
  request: { params: QueueCallParams, body: QueueCommandRequest },
  responses: { 200: QueueCardResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const queueRecall = defineContract({
  operationId: 'queueRecall',
  method: 'POST',
  path: '/queue/:queueId/recall',
  summary: 'Call the patient in the room again',
  // 409 `nobody_in_room`, `occurrence_not_live`; 429 `recall_too_soon`.
  request: { params: QueueIdParams, body: QueueCommandRequest },
  responses: {
    200: QueueRecallResult,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
    429: ErrorEnvelope,
  },
});

export const queueCallEntry = defineContract({
  operationId: 'queueCallEntry',
  method: 'POST',
  path: '/queue/entries/:appointmentId/call',
  summary: 'Call a specific waiting patient now',
  // 409 `invalid_transition` (not waiting; with `status`), `stale` (with `card`), `not_today`.
  request: { params: QueueEntryParams, body: QueueCallEntryRequest },
  responses: { 200: QueueCallResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const queueBackToWaiting = defineContract({
  operationId: 'queueBackToWaiting',
  method: 'POST',
  path: '/queue/entries/:appointmentId/back-to-waiting',
  summary: 'Send the patient in the room back to waiting, first among the waiting',
  // 409 `invalid_transition`, `not_today`.
  request: { params: QueueEntryParams, body: QueueCommandRequest },
  responses: { 200: QueueMoveResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const queueReopen = defineContract({
  operationId: 'queueReopen',
  method: 'POST',
  path: '/queue/entries/:appointmentId/reopen',
  summary: 'Reopen a visit done today: back in the room',
  // 409 `invalid_transition`, `not_today`.
  request: { params: QueueEntryParams, body: QueueCommandRequest },
  responses: { 200: QueueMoveResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const queueDelaySet = defineContract({
  operationId: 'queueDelaySet',
  method: 'PUT',
  path: '/queue/:queueId/delay',
  summary: 'Record the doctor’s delay for the occurrence, or that they started',
  request: { params: QueueIdParams, body: QueueDelayRequest },
  responses: { 200: QueueDelayResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const queueDelayClear = defineContract({
  operationId: 'queueDelayClear',
  method: 'DELETE',
  path: '/queue/:queueId/delay',
  summary: 'Clear the doctor’s delay for the occurrence',
  request: { params: QueueIdParams, body: QueueDelayClearRequest },
  responses: { 200: QueueDelayResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const queueDelayAudience = defineContract({
  operationId: 'queueDelayAudience',
  method: 'POST',
  path: '/queue/:queueId/delay/audience',
  summary: 'Who would be told of a delay of so many minutes, and how (nothing is written)',
  request: { params: QueueIdParams, body: DelayAudienceRequest },
  responses: { 200: DelayAudience, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const queueRoomSet = defineContract({
  operationId: 'queueRoomSet',
  method: 'PUT',
  path: '/queue/:queueId/room',
  summary: 'Set the doctor’s room for the day (null: the default room)',
  // 404 `not_found` (an archived room or another branch's); 409 `occurrence_not_live`.
  request: { params: QueueIdParams, body: QueueRoomRequest },
  responses: { 200: QueueCardResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const queueMine = defineContract({
  operationId: 'queueMine',
  method: 'GET',
  path: '/queue/mine',
  summary: 'The doctor’s own queue of today («دوري»)',
  request: { query: QueueMineQuery },
  responses: { 200: QueueMine, 404: ErrorEnvelope },
});
