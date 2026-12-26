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
// The types and their payloads are in offline-command-payloads.ts.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import {
  OFFLINE_BILLING_CONFLICTS,
  OFFLINE_BILLING_NOTICES,
  OFFLINE_BILLING_REJECTIONS,
  OFFLINE_NOTICE_FIELDS,
  OfflineRemapFinal,
} from './offline-billing-commands.ts';
import {
  OfflineCommandPayload,
  OfflineCommandType,
  type OfflinePayloadOf,
} from './offline-command-payloads.ts';

const Stamp = z.iso.datetime();

export const OFFLINE_COMMAND_RULES = {
  /** At most this many commands per request (413 `batch_too_large` above). */
  maxBatch: 200,
  /** The chunk the client sends. */
  chunk: 50,
  /** A queue change older than this belongs to a day that is over: conflict `not_today`. */
  queueMaxAgeHours: 36,
  /**
   * Money (`issue_invoice`, `pay`, `deposit`, `refund`) and a chart registered are taken up to
   * this age, else `rejected` `too_old` (audit SCH-02, BIL-2). A weekend and a holiday must fit;
   * never above `keepDays`, so a result is still stored for any repeat young enough to apply.
   * Recommended, waiting for the owner's decision (spec A-06, criterion 28).
   */
  maxAgeDays: 7,
  /** Stored results are kept this long (deleted on a later upload). */
  keepDays: 7,
} as const;

/**
 * One change made offline: its id (kept across retries), type, payload (the type's own fields) and
 * the device's time.
 */
export const OfflineCommand = z
  .strictObject({
    commandId: z.uuid(),
    type: OfflineCommandType,
    payload: OfflineCommandPayload,
    deviceTime: Stamp,
  })
  .meta({ id: 'OfflineCommand' });

/** A command as the server reads it once checked: its payload typed by its `type`. */
export type OfflineCommand = {
  [T in OfflineCommandType]: {
    commandId: string;
    type: T;
    payload: OfflinePayloadOf<T>;
    deviceTime: string;
  };
}[OfflineCommandType];

/**
 * The upload: the session's device and the commands in the order they were made. More than
 * `maxBatch` answers 413 `batch_too_large` (the schema's own cap only bounds the body).
 */
export const OfflineCommandsRequest = z
  .strictObject({
    deviceId: z.uuid(),
    commands: z.array(OfflineCommand).min(1).max(1000),
    /**
     * What the device's clock shows as it sends: the server moves every `deviceTime` by the
     * difference from its own clock. Absent from an app cached before it (then no correction).
     */
    sentAt: Stamp.optional(),
  })
  .meta({ id: 'OfflineCommandsRequest' });

/**
 * A command as it arrives: the envelope checked, the payload not yet. The service checks it with
 * `readOfflinePayload`, so one bad payload is rejected alone and never the whole upload.
 */
export const OfflineCommandEnvelope = OfflineCommand.extend({ payload: z.unknown() }).meta({
  id: 'OfflineCommandEnvelope',
});
export type OfflineCommandEnvelope = z.infer<typeof OfflineCommandEnvelope>;

/** The upload as the server reads it: `OfflineCommandsRequest` with its payloads unchecked. */
export const OfflineUpload = OfflineCommandsRequest.extend({
  commands: z.array(OfflineCommandEnvelope).min(1).max(1000),
}).meta({ id: 'OfflineUpload' });
export type OfflineUpload = z.infer<typeof OfflineUpload>;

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
  request: { body: OfflineCommandsRequest, reads: OfflineUpload },
  responses: { 200: OfflineCommandsResult, 403: ErrorEnvelope, 413: ErrorEnvelope },
});
