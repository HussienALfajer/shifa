// «الإشعارات» (spec A-11b criteria 17, 18, 28, 29, 59, 63; slice A-11b-04; the screen contract's
// `A11bInbox` and `A11bNotify`). Every message to the account, twelve months. A line names a person, a
// clinic and a time or number; of a paper only that there is one. A push says less still: its
// `data` holds `event`, `messageId` and ids to open, and the app writes the words from this list.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';

const Stamp = z.iso.datetime();
const Cursor = z.string().min(1).max(300);

/** The clinic's messages (A-09, A-11a), then the app's own news. */
export const InboxEvent = z
  .enum([
    'booked',
    'moved',
    'cancelled',
    'reminder',
    'reminder_soon',
    'delay',
    'delay_cleared',
    'follow_up',
    'installment',
    'request_accepted',
    'request_declined',
    'request_unanswered',
    'turn_near',
    'turn_called',
    'turn_back',
    'leave_now',
    'paper_ready',
    'access_changed',
    'chart_phone_changed',
    'new_device',
    // Asked for at a reception, and not done yet: `startsAt` says when, and using the account refuses
    // it (ADR-0069). A deletion without it has begun: a sign-in keeps the account.
    'opening_asked',
    'deletion_asked',
  ])
  .meta({ id: 'InboxEvent' });
export type InboxEvent = z.infer<typeof InboxEvent>;

/**
 * `event` of a push's data: an inbox event, `turn_over` (silent: take the turn's notifications
 * away), `turn` (silent: the live turn moved) or `test`.
 */
export const PUSH_SILENT_EVENTS = ['turn_over', 'turn'] as const;

export const InboxSubject = z
  .object({
    startsAt: Stamp.nullable(),
    number: z.int().min(1).nullable(),
    ahead: z.int().min(0).nullable(),
    expectedAt: Stamp.nullable(),
    /** Minutes of a delay. */
    delayMinutes: z.int().min(0).nullable(),
    /** Where to go, of `turn_called`: a room, or the doctor's name. */
    destination: z.string().nullable(),
  })
  .meta({ id: 'InboxSubject' });
export type InboxSubject = z.infer<typeof InboxSubject>;
export const InboxTargetKind = z
  .enum(['appointment', 'paper', 'person', 'devices'])
  .meta({ id: 'InboxTargetKind' });
/** `id`: null of `devices`. */
export const InboxTarget = z
  .object({ kind: InboxTargetKind, id: z.uuid().nullable() })
  .meta({ id: 'InboxTarget' });
export const InboxAlso = z.enum(['whatsapp']).meta({ id: 'InboxAlso' });
export const InboxItem = z
  .object({
    id: z.uuid(),
    event: InboxEvent,
    personId: z.uuid().nullable(),
    clinicName: z.string().nullable(),
    at: Stamp,
    subject: InboxSubject.nullable(),
    /** The channels that carried it too. */
    also: z.array(InboxAlso),
    target: InboxTarget.nullable(),
    readAt: Stamp.nullable(),
  })
  .meta({ id: 'InboxItem' });
export type InboxItem = z.infer<typeof InboxItem>;

export const InboxQuery = z.object({ cursor: Cursor.optional() }).meta({ id: 'InboxQuery' });
export const InboxList = z
  .object({
    items: z.array(InboxItem),
    nextCursor: Cursor.nullable(),
    unread: z.int().min(0),
  })
  .meta({ id: 'InboxList' });
export type InboxList = z.infer<typeof InboxList>;
export const ReadInbox = z
  .strictObject({
    ids: z.array(z.uuid()).min(1).max(100).optional(),
    all: z.literal(true).optional(),
  })
  .superRefine((value, ctx) => {
    if ((value.ids === undefined) === (value.all === undefined)) {
      ctx.addIssue({ code: 'custom', path: ['ids'] });
    }
  })
  .meta({ id: 'ReadInbox' });
export type ReadInbox = z.infer<typeof ReadInbox>;
export const InboxUnread = z.object({ unread: z.int().min(0) }).meta({ id: 'InboxUnread' });
export type InboxUnread = z.infer<typeof InboxUnread>;

export const patientInbox = defineContract({
  operationId: 'patientInbox',
  method: 'GET',
  path: '/patient/inbox',
  summary: 'Every message to this account in the last 12 months, newest first',
  request: { query: InboxQuery },
  responses: { 200: InboxList },
});

export const patientInboxRead = defineContract({
  operationId: 'patientInboxRead',
  method: 'POST',
  path: '/patient/inbox/read',
  summary: 'Mark lines read, or all of them; an unknown id is passed over',
  request: { body: ReadInbox },
  responses: { 200: InboxUnread, 400: ErrorEnvelope },
});
