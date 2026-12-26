// Offline reception's upload (spec A-05 criteria 22–25, 27, 30, 41, 42; slice A-05-09; the screen
// contract's rows "Sync" and "After sync" and its offline command table): a reception device sends
// the changes it made offline, in the order it made them, to `POST /offline/commands` (1–200 per
// request: 413 `batch_too_large` above; the client sends chunks of 50). Each command is applied by
// the same code as its online twin, in its own transaction, and answered in request order:
// * `applied` (with `remaps` of the provisional ticket number, file number and public token the
//   device minted, and a `notice` the reception must see, e.g. an automatic no-show undone);
// * `replayed`: the command was applied before (a repeat of the same id answers what the first
//   answer gave, remaps included);
// * `conflict` (`code` and `detail`: who made the change that won, when, from which device): the
//   command is kept on the device for «بعد المزامنة», never applied later;
// * `rejected` (`code`): the command can never apply (its payload, the member's permission, a
//   registration it depended on, a device time too old, or an unexpected failure of its apply,
//   `server_error`: stored like the others, so one bad command never blocks the outbox).
// A result is stored with the command, so a replay always answers the same result (a conflict
// stays a conflict). The body's `deviceId` must be the session's device (403 `device_mismatch`,
// nothing applied). Keys only, never Arabic text: labels come from i18n on the client.
// A-06-08 adds the billing types `issue_invoice`, `pay`, `deposit`, `refund` (payloads in
// offline-billing-commands.ts): a billing conflict that keeps the money (`invoice_voided_online`,
// `session_past_day`, `session_closed`) answers `conflict` with `created` and `remaps` filled.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import {
  OFFLINE_BILLING_CONFLICTS,
  OFFLINE_BILLING_NOTICES,
  OFFLINE_BILLING_PAYLOAD_FIELDS,
  OFFLINE_BILLING_REJECTIONS,
  OFFLINE_NOTICE_FIELDS,
  OfflineDepositPayload,
  OfflineIssueInvoicePayload,
  OfflinePayPayload,
  OfflineRefundPayload,
  OfflineRemapFinal,
} from './offline-billing-commands.ts';
import { CreatePatientRequest } from './patients.ts';
import { QUEUE_CALL_RULES } from './queue-calls.ts';
import { EmergencyReason, QueueDelayReason } from './queue-card.ts';
import { QueueMoveTo } from './queue-order.ts';
import { PROVISIONAL_TICKET_TOKEN } from './queue-tickets.ts';

const Stamp = z.iso.datetime();

export const OFFLINE_COMMAND_RULES = {
  /** At most this many commands per request (413 `batch_too_large` above). */
  maxBatch: 200,
  /** The chunk the client sends. */
  chunk: 50,
  /** A command whose device time is older than this is `rejected` `too_old` (A-05-08's keep). */
  maxAgeHours: 36,
  /** Stored results are kept this long (deleted on a later upload). */
  keepDays: 7,
} as const;

export const OfflineCommandType = z
  .enum([
    'register_patient',
    'add_walk_in',
    'arrive',
    'no_show',
    'undo_no_show',
    'next',
    'recall',
    'call',
    'back_to_waiting',
    'reopen',
    'emergency',
    'move',
    'delay',
    'clear_delay',
    'room',
    // A-06-08: offline cash (offline-billing-commands.ts)
    'issue_invoice',
    'pay',
    'deposit',
    'refund',
  ])
  .meta({ id: 'OfflineCommandType' });
export type OfflineCommandType = z.infer<typeof OfflineCommandType>;

const ProvisionalTicketNumber = z.int().min(1);
const ProvisionalToken = z.string().regex(PROVISIONAL_TICKET_TOKEN);

/** A chart registered offline (A-03's quick registration) with the device's «م-0012» number. */
export const OfflineRegisterPatientPayload = z
  .strictObject({ patient: CreatePatientRequest, provisionalFileNumber: z.int().min(1) })
  .meta({ id: 'OfflineRegisterPatientPayload' });

/**
 * A walk-in as `POST /queue/walk-ins`: `patientRef` a chart's id, or the command id of a
 * `register_patient` earlier in the outbox.
 */
export const OfflineAddWalkInPayload = z
  .strictObject({
    branchId: z.uuid(),
    doctorMemberId: z.uuid(),
    typeId: z.uuid(),
    patientRef: z.uuid(),
    provisionalTicketNumber: ProvisionalTicketNumber,
    provisionalToken: ProvisionalToken,
  })
  .meta({ id: 'OfflineAddWalkInPayload' });

/** «حضر» (and the undo of a no-show) with the ticket the device printed. */
export const OfflineArrivePayload = z
  .strictObject({
    appointmentId: z.uuid(),
    provisionalTicketNumber: ProvisionalTicketNumber.optional(),
    provisionalToken: ProvisionalToken.optional(),
  })
  .meta({ id: 'OfflineArrivePayload' });

/**
 * «لم يحضر» offline. `arrived`: the device showed the patient waiting (they checked in and left);
 * without it, a patient the server has as arrived stays there (conflict `invalid_transition`).
 */
export const OfflineNoShowPayload = z
  .strictObject({ appointmentId: z.uuid(), arrived: z.literal(true).optional() })
  .meta({ id: 'OfflineNoShowPayload' });

/** A move on one appointment (call, back to waiting, reopen). */
export const OfflineEntryPayload = z
  .strictObject({ appointmentId: z.uuid() })
  .meta({ id: 'OfflineEntryPayload' });

/**
 * «التالي» offline (OD-176): `appointmentId` the waiting patient the device called (null: it only
 * ended the visit), `doneAppointmentId` the one it finished. Applied only while that patient is
 * still waiting, else conflict `already_called` with the call that won.
 */
export const OfflineNextPayload = z
  .strictObject({
    queueId: z.uuid(),
    appointmentId: z.uuid().nullable(),
    doneAppointmentId: z.uuid().nullable(),
  })
  .meta({ id: 'OfflineNextPayload' });

/** A write on an occurrence (recall, clear the delay). */
export const OfflineQueuePayload = z
  .strictObject({ queueId: z.uuid() })
  .meta({ id: 'OfflineQueuePayload' });

export const OfflineEmergencyPayload = z
  .strictObject({ appointmentId: z.uuid(), reason: EmergencyReason })
  .meta({ id: 'OfflineEmergencyPayload' });

/** A move by hand, re-applied against the server's order (`after` a patient gone: `stale`). */
export const OfflineMovePayload = z
  .strictObject({
    appointmentId: z.uuid(),
    to: QueueMoveTo,
    afterAppointmentId: z.uuid().optional(),
  })
  .meta({ id: 'OfflineMovePayload' });

export const OfflineDelayPayload = z
  .strictObject({
    queueId: z.uuid(),
    minutes: z
      .int()
      .min(QUEUE_CALL_RULES.delayMinMinutes)
      .max(QUEUE_CALL_RULES.delayMaxMinutes)
      .optional(),
    started: z.literal(true).optional(),
    reason: QueueDelayReason.optional(),
  })
  .refine((v) => (v.minutes === undefined) !== (v.started === undefined), {
    path: ['minutes'],
    message: 'minutes or started',
  })
  .meta({ id: 'OfflineDelayPayload' });

export const OfflineRoomPayload = z
  .strictObject({ queueId: z.uuid(), roomId: z.uuid().nullable() })
  .meta({ id: 'OfflineRoomPayload' });

/** Each type's payload, checked strictly (unknown keys and another type's fields refused). */
const PAYLOADS = {
  register_patient: OfflineRegisterPatientPayload,
  add_walk_in: OfflineAddWalkInPayload,
  arrive: OfflineArrivePayload,
  undo_no_show: OfflineArrivePayload,
  no_show: OfflineNoShowPayload,
  next: OfflineNextPayload,
  recall: OfflineQueuePayload,
  call: OfflineEntryPayload,
  back_to_waiting: OfflineEntryPayload,
  reopen: OfflineEntryPayload,
  emergency: OfflineEmergencyPayload,
  move: OfflineMovePayload,
  delay: OfflineDelayPayload,
  clear_delay: OfflineQueuePayload,
  room: OfflineRoomPayload,
  issue_invoice: OfflineIssueInvoicePayload,
  pay: OfflinePayPayload,
  deposit: OfflineDepositPayload,
  refund: OfflineRefundPayload,
} as const satisfies Record<OfflineCommandType, z.ZodType>;

/**
 * Every payload field of every type, each optional, as one named object (the generated clients
 * hold no unions); the command's `type` decides which fields it takes (`PAYLOADS`). `reason` is
 * an `EmergencyReason` for `emergency` and a `QueueDelayReason` for `delay`.
 */
export const OfflineCommandPayload = z
  .strictObject({
    patient: CreatePatientRequest.optional(),
    provisionalFileNumber: z.int().min(1).optional(),
    branchId: z.uuid().optional(),
    doctorMemberId: z.uuid().optional(),
    typeId: z.uuid().optional(),
    patientRef: z.uuid().optional(),
    provisionalTicketNumber: ProvisionalTicketNumber.optional(),
    provisionalToken: z.string().optional(),
    queueId: z.uuid().optional(),
    appointmentId: z.uuid().nullable().optional(),
    doneAppointmentId: z.uuid().nullable().optional(),
    reason: z.string().optional(),
    to: QueueMoveTo.optional(),
    afterAppointmentId: z.uuid().optional(),
    minutes: z.int().optional(),
    started: z.literal(true).optional(),
    arrived: z.literal(true).optional(),
    roomId: z.uuid().nullable().optional(),
    ...OFFLINE_BILLING_PAYLOAD_FIELDS,
  })
  .meta({ id: 'OfflineCommandPayload' });

/**
 * One change made offline: its id (kept across retries), type, payload (as `PAYLOADS[type]`:
 * 400 `validation_failed` at `payload.<field>` otherwise) and the device's time.
 */
export const OfflineCommand = z
  .strictObject({
    commandId: z.uuid(),
    type: OfflineCommandType,
    payload: OfflineCommandPayload,
    deviceTime: Stamp,
  })
  .superRefine((command, ctx) => {
    const checked = PAYLOADS[command.type].safeParse(command.payload);
    if (checked.success) return;
    for (const issue of checked.error.issues) {
      ctx.addIssue({ code: 'custom', path: ['payload', ...issue.path], message: issue.message });
    }
  })
  .meta({ id: 'OfflineCommand' });

/** A command as the server reads it once checked: its payload typed by its `type`. */
export type OfflineCommand = {
  [T in OfflineCommandType]: {
    commandId: string;
    type: T;
    payload: z.infer<(typeof PAYLOADS)[T]>;
    deviceTime: string;
  };
}[OfflineCommandType];

/**
 * The upload: the session's device and the commands in the order they were made. More than
 * `maxBatch` answers 413 `batch_too_large` (the schema's own cap only bounds the body).
 */
export const OfflineCommandsRequest = z
  .strictObject({ deviceId: z.uuid(), commands: z.array(OfflineCommand).min(1).max(1000) })
  .meta({ id: 'OfflineCommandsRequest' });
/** The upload as the server reads it once checked (each command typed by its `type`). */
export interface OfflineCommandsRequest {
  deviceId: string;
  commands: OfflineCommand[];
}

export const OfflineOutcome = z
  .enum(['applied', 'replayed', 'conflict', 'rejected'])
  .meta({ id: 'OfflineOutcome' });
export type OfflineOutcome = z.infer<typeof OfflineOutcome>;

export const OfflineConflictCode = z
  .enum([
    'cancelled_online',
    'not_today',
    'outside_arrival_window',
    'invalid_transition',
    'visit_written',
    'already_called',
    'nobody_waiting',
    'nobody_in_room',
    'recall_too_soon',
    'occurrence_not_live',
    'stale',
    'no_shift_now',
    ...OFFLINE_BILLING_CONFLICTS,
  ])
  .meta({ id: 'OfflineConflictCode' });
export type OfflineConflictCode = z.infer<typeof OfflineConflictCode>;

export const OfflineRejectedCode = z
  .enum([
    'validation_failed',
    'forbidden',
    'not_found',
    'command_id_taken',
    'depends_on_failed',
    'too_old',
    // the command's apply failed unexpectedly (A-05-13): stored, so the outbox moves on
    'server_error',
    ...OFFLINE_BILLING_REJECTIONS,
  ])
  .meta({ id: 'OfflineRejectedCode' });
export type OfflineRejectedCode = z.infer<typeof OfflineRejectedCode>;

export const OfflineNoticeCode = z
  .enum(['auto_no_show_undone', ...OFFLINE_BILLING_NOTICES])
  .meta({ id: 'OfflineNoticeCode' });

/** A provisional value the device minted and the server's (each absent when unchanged). */
export const OfflineRemapNumber = z
  .object({ from: z.int().min(1), to: z.int().min(1) })
  .meta({ id: 'OfflineRemapNumber' });
export const OfflineRemapToken = z
  .object({ from: z.string(), to: z.string() })
  .meta({ id: 'OfflineRemapToken' });

export const OfflineRemaps = z
  .object({
    ticketNumber: OfflineRemapNumber.optional(),
    fileNumber: OfflineRemapNumber.optional(),
    publicToken: OfflineRemapToken.optional(),
    invoiceNumber: OfflineRemapFinal.optional(),
    receiptNumber: OfflineRemapFinal.optional(),
  })
  .meta({ id: 'OfflineRemaps' });
export type OfflineRemaps = z.infer<typeof OfflineRemaps>;

/** Who made the change that won, when, and from which device (null when unknown). */
export const OfflineConflictDetail = z
  .object({
    byName: z.string().nullable(),
    at: Stamp.nullable(),
    deviceLabel: z.string().nullable(),
  })
  .meta({ id: 'OfflineConflictDetail' });
export type OfflineConflictDetail = z.infer<typeof OfflineConflictDetail>;

export const OfflineConflict = z
  .object({ code: OfflineConflictCode, detail: OfflineConflictDetail })
  .meta({ id: 'OfflineConflict' });

export const OfflineRejected = z
  .object({ code: OfflineRejectedCode })
  .meta({ id: 'OfflineRejected' });

export const OfflineNotice = z
  .object({ code: OfflineNoticeCode, ...OFFLINE_NOTICE_FIELDS })
  .meta({ id: 'OfflineNotice' });

/**
 * What an applied or replayed command created (A-05-16): the chart of `register_patient`, the
 * appointment and chart of `add_walk_in`; the reprint after sync and «فتح الملف» need them.
 */
export const OfflineCreated = z
  .object({
    appointmentId: z.uuid().optional(),
    patientId: z.uuid().optional(),
    /** A-06-08: the invoice and receipt a billing command wrote, for the reprint. */
    invoiceId: z.uuid().optional(),
    receiptId: z.uuid().optional(),
  })
  .meta({ id: 'OfflineCreated' });
export type OfflineCreated = z.infer<typeof OfflineCreated>;

export const OfflineCommandResult = z
  .object({
    commandId: z.uuid(),
    outcome: OfflineOutcome,
    remaps: OfflineRemaps,
    conflict: OfflineConflict.nullable(),
    notice: OfflineNotice.nullable(),
    /** Probable duplicates of a chart registered offline (criterion 25; flagged for the owner). */
    duplicateOf: z.array(z.uuid()),
    rejected: OfflineRejected.nullable(),
    /**
     * What the command wrote: `register_patient`, `add_walk_in` and the billing types when applied
     * or replayed, and a billing conflict that kept the money (A-06-08); null otherwise.
     */
    created: OfflineCreated.nullable(),
  })
  .meta({ id: 'OfflineCommandResult' });
export type OfflineCommandResult = z.infer<typeof OfflineCommandResult>;

export const OfflineCommandsResult = z
  .object({ serverTime: Stamp, results: z.array(OfflineCommandResult) })
  .meta({ id: 'OfflineCommandsResult' });
export type OfflineCommandsResult = z.infer<typeof OfflineCommandsResult>;

export const offlineCommands = defineContract({
  operationId: 'offlineCommands',
  method: 'POST',
  path: '/offline/commands',
  summary: 'Upload the changes a reception device made offline, in order; each one’s result',
  // 413 `batch_too_large`; 403 `device_mismatch` (nothing applied), `forbidden`.
  request: { body: OfflineCommandsRequest },
  responses: { 200: OfflineCommandsResult, 403: ErrorEnvelope, 413: ErrorEnvelope },
});
