// «الرسائل» in the chart and the appointment (spec A-09 criteria 12, 20, 37; slice A-09-04; the
// screen contract's `MessageHead` and `OptIn`): how each message stands, never its text in a list,
// the text rebuilt on demand, and sending one again. Nothing says "sent" before it left.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { MessageEvent, MessageState } from './messaging-texts.ts';
import { CalendarDate } from './patient-input.ts';

const Stamp = z.iso.datetime();
const Cursor = z.string().min(1).max(200);

export const MessageChannelName = z
  .enum(['inbox', 'push', 'whatsapp', 'manual', 'call'])
  .meta({ id: 'MessageChannelName' });
export type MessageChannelName = z.infer<typeof MessageChannelName>;

/** Why a member must send it, or call; `no_reply` was reminded and did not answer. */
export const TaskReasonKey = z
  .enum([
    'no_opt_in',
    'opted_out',
    'failed',
    'maybe_sent',
    'whatsapp_stopped',
    'too_late',
    'no_reply',
  ])
  .meta({ id: 'TaskReasonKey' });
export type TaskReasonKey = z.infer<typeof TaskReasonKey>;

/** Why a message stands as it does: a task's reason, or why it was never sent. */
export const MessageReason = z
  .enum([
    ...TaskReasonKey.options,
    'changed',
    'expired',
    'event_off',
    'replaced',
    'settled',
    'clinic_suspended',
    'told_at_booking',
    'dismissed',
  ])
  .meta({ id: 'MessageReason' });
export type MessageReason = z.infer<typeof MessageReason>;

/** One message: ids, times and states only. */
export const MessageHead = z
  .object({
    id: z.uuid(),
    event: MessageEvent,
    appointmentId: z.uuid().nullable(),
    /** The appointment's time it speaks of (a number's expected time); null for an installment. */
    subjectAt: Stamp.nullable(),
    /** The day a follow-up or an installment is due. */
    dueDate: CalendarDate.nullable(),
    /** Null while no channel took it. */
    channel: MessageChannelName.nullable(),
    state: MessageState,
    /** When it came to stand so. */
    at: Stamp,
    /** Only while it waits: when it may leave. */
    dueAt: Stamp.nullable(),
    reason: MessageReason.nullable(),
    /** Who sent it by hand or called; null in a support session, and while nobody did. */
    byName: z.string().nullable(),
  })
  .meta({ id: 'MessageHead' });
export type MessageHead = z.infer<typeof MessageHead>;

export const OptInState = z.enum(['on', 'never', 'stopped']).meta({ id: 'OptInState' });
export type OptInState = z.infer<typeof OptInState>;

/** What the chart's phone said to the clinic's number (criteria 15, 16). */
export const OptIn = z
  .object({
    state: OptInState,
    /** Since when; null for `never`. */
    since: Stamp.nullable(),
    /** How many active charts share the phone. */
    charts: z.int().min(0),
    /** When reception proved the phone in this clinic (criterion 28). */
    phoneVerifiedAt: Stamp.nullable(),
  })
  .meta({ id: 'OptIn' });
export type OptIn = z.infer<typeof OptIn>;

/** Newest first. Without `billing.view` installments are left out as if they did not exist. */
export const MessageHistory = z
  .object({
    optIn: OptIn,
    items: z.array(MessageHead),
    nextCursor: Cursor.nullable(),
  })
  .meta({ id: 'MessageHistory' });
export type MessageHistory = z.infer<typeof MessageHistory>;

export const MessageSubjectParams = z.object({ id: z.uuid() }).meta({ id: 'MessageSubjectParams' });

export const MessageHistoryQuery = z
  .object({ cursor: Cursor.optional() })
  .meta({ id: 'MessageHistoryQuery' });

export const MessageText = z.object({ text: z.string() }).meta({ id: 'MessageText' });
export type MessageText = z.infer<typeof MessageText>;

/** What can be sent again from the appointment (gap 5). */
export const ResendableEvent = z
  .enum(['reminder', 'moved', 'cancelled'])
  .meta({ id: 'ResendableEvent' });
export type ResendableEvent = z.infer<typeof ResendableEvent>;

export const SendMessageAgain = z
  .strictObject({ commandId: z.uuid(), event: ResendableEvent })
  .meta({ id: 'SendMessageAgain' });
export type SendMessageAgain = z.infer<typeof SendMessageAgain>;

export const patientsMessages = defineContract({
  operationId: 'patientsMessages',
  method: 'GET',
  path: '/patients/:id/messages',
  summary: 'A chart’s messages, newest first, and whether its phone turned them on',
  request: { params: MessageSubjectParams, query: MessageHistoryQuery },
  responses: { 200: MessageHistory, 403: ErrorEnvelope, 404: ErrorEnvelope },
});

export const appointmentsMessages = defineContract({
  operationId: 'appointmentsMessages',
  method: 'GET',
  path: '/appointments/:id/messages',
  summary: 'An appointment’s messages, newest first, and whether its phone turned them on',
  request: { params: MessageSubjectParams },
  responses: { 200: MessageHistory, 403: ErrorEnvelope, 404: ErrorEnvelope },
});

export const messagingText = defineContract({
  operationId: 'messagingText',
  method: 'GET',
  path: '/messaging/messages/:id/text',
  summary: 'A message’s text, rebuilt from the wording it was sent with',
  request: { params: MessageSubjectParams },
  // 403 `support_read_only`: a text holds a name.
  responses: { 200: MessageText, 403: ErrorEnvelope, 404: ErrorEnvelope },
});
