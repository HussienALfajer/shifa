// «الإشعارات» (spec A-09 criteria 23, 43, 56; slice A-09-04): what this member may act on, for 30
// days. Replies and tasks need `messages.send` in their branch, WhatsApp's own troubles are the
// owner's. Those of one kind and day are one row with its count. Read per member. A support session
// sees no name.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';

const Stamp = z.iso.datetime();
const count = z.int().min(0);
const Cursor = z.string().min(1).max(200);

export const NOTICE_RULES = { keptDays: 30, readMax: 100 } as const;

export const NoticeKind = z
  .enum([
    'cancel_request',
    'unclear_reply',
    'late_reply',
    'tasks_due',
    'whatsapp_paused',
    'whatsapp_unlinked',
    'whatsapp_unseen',
    // Online (A-11a-04): booked, a request to answer, moved or cancelled by the patient; and the
    // member's own as a doctor: their verification decided, their licence near its end.
    'online_booking',
    'booking_request',
    'online_move',
    'online_cancel',
    'verification_decided',
    'licence_ending',
  ])
  .meta({ id: 'NoticeKind' });
export type NoticeKind = z.infer<typeof NoticeKind>;

/** The appointment of one reply; of `tasks_due` only when the soonest is. */
export const NoticeSubject = z
  .object({
    appointmentId: z.uuid().nullable(),
    patientName: z.string().nullable(),
    doctorName: z.string().nullable(),
    startsAt: Stamp.nullable(),
  })
  .meta({ id: 'NoticeSubject' });

export const Notice = z
  .object({
    /** The newest of the row; reading it reads those behind it. */
    id: z.uuid(),
    kind: NoticeKind,
    at: Stamp,
    /** How many replies, tasks or times the row stands for. */
    count: z.int().min(1),
    branchId: z.uuid().nullable(),
    /** Null for WhatsApp's own, and where the row stands for several replies. */
    subject: NoticeSubject.nullable(),
    readAt: Stamp.nullable(),
    /** Who dealt with the reply meanwhile. */
    handledBy: z.string().nullable(),
  })
  .meta({ id: 'Notice' });
export type Notice = z.infer<typeof Notice>;

export const NoticeListQuery = z
  .object({ cursor: Cursor.optional() })
  .meta({ id: 'NoticeListQuery' });

export const NoticeList = z
  .object({ items: z.array(Notice), nextCursor: Cursor.nullable() })
  .meta({ id: 'NoticeList' });
export type NoticeList = z.infer<typeof NoticeList>;

/** Rows not read yet, as the list shows them. */
export const NoticeCount = z.object({ unread: count }).meta({ id: 'NoticeCount' });
export type NoticeCount = z.infer<typeof NoticeCount>;

/** Some rows, or every one up to the newest seen. */
export const ReadNotices = z
  .strictObject({
    ids: z.array(z.uuid()).min(1).max(NOTICE_RULES.readMax).optional(),
    upTo: z.uuid().optional(),
  })
  .superRefine((value, ctx) => {
    if ((value.ids === undefined) === (value.upTo === undefined)) {
      ctx.addIssue({ code: 'custom', path: ['ids'] });
    }
  })
  .meta({ id: 'ReadNotices' });
export type ReadNotices = z.infer<typeof ReadNotices>;

export const meNoticesCount = defineContract({
  operationId: 'meNoticesCount',
  method: 'GET',
  path: '/me/notices/count',
  summary: 'How many notices the member has not read',
  background: true,
  request: {},
  responses: { 200: NoticeCount, 403: ErrorEnvelope },
});

export const meNotices = defineContract({
  operationId: 'meNotices',
  method: 'GET',
  path: '/me/notices',
  summary: 'The member’s notices of the last 30 days, newest first',
  request: { query: NoticeListQuery },
  responses: { 200: NoticeList, 403: ErrorEnvelope },
});

export const meNoticesRead = defineContract({
  operationId: 'meNoticesRead',
  method: 'POST',
  path: '/me/notices/read',
  summary: 'Mark notices read',
  request: { body: ReadNotices },
  responses: { 200: NoticeCount, 403: ErrorEnvelope },
});
