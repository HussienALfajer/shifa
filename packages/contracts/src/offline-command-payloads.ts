// The offline command types and their payloads (spec A-05's offline command table; slices A-05-09
// and A-06-08): each type's own strict schema, and the one flat object the generated clients see
// (they hold no unions). The server reads each payload on its own with `readOfflinePayload`, so a
// payload its type refuses is that command's `rejected` `validation_failed` and the rest of the
// upload goes on (audit PAT-02: before, one bad command answered 400 for the whole outbox).
import { z } from 'zod';
import {
  OFFLINE_BILLING_PAYLOAD_FIELDS,
  OfflineDepositPayload,
  OfflineIssueInvoicePayload,
  OfflinePayPayload,
  OfflineRefundPayload,
} from './offline-billing-commands.ts';
import { CreatePatientRequest } from './patients.ts';
import { QUEUE_CALL_RULES } from './queue-calls.ts';
import { EmergencyReason, QueueDelayReason } from './queue-card.ts';
import { QueueMoveTo } from './queue-order.ts';
import { PROVISIONAL_TICKET_TOKEN } from './queue-tickets.ts';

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

/** The checked payload of a type. */
export type OfflinePayloadOf<T extends OfflineCommandType> = z.infer<(typeof PAYLOADS)[T]>;

/** The payload as its type reads it, or null when the type's schema refuses it. */
export function readOfflinePayload<T extends OfflineCommandType>(
  type: T,
  payload: unknown,
): OfflinePayloadOf<T> | null {
  const read = PAYLOADS[type].safeParse(payload);
  return read.success ? (read.data as OfflinePayloadOf<T>) : null;
}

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
