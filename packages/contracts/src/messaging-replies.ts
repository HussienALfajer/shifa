// «ردود تحتاجك» (spec A-09 criteria 17, 18, 40, 41; OD-266; slice A-09-04): what patients answered to
// a reminder and a person must decide. «تأكيد» confirms by itself and is not here. A reply is its
// kind and time: what the patient wrote is never kept, so never shown.
import { z } from 'zod';
import { AppointmentStatus } from './appointment-status.ts';
import { defineContract } from './define.ts';
import { ReplyHandled } from './error-shapes.ts';
import { ErrorEnvelope } from './errors.ts';
import { MessageSubjectParams } from './messaging-history.ts';
import { TaskBranchQuery, TaskCommand, TaskPatient } from './messaging-tasks.ts';

const Stamp = z.iso.datetime();

/** `late`: one of the two words after the appointment's time, or after it was moved or cancelled. */
export const ReplyKind = z.enum(['cancel_request', 'unclear', 'late']).meta({ id: 'ReplyKind' });
export type ReplyKind = z.infer<typeof ReplyKind>;

export const ReplyAppointment = z
  .object({
    id: z.uuid(),
    /** As it is now: a number's expected time, else the booked time. */
    startsAt: Stamp,
    doctorName: z.string().nullable(),
    state: AppointmentStatus,
    /** For `expectedUpdatedAt` of a cancellation or a confirmation. */
    updatedAt: Stamp,
  })
  .meta({ id: 'ReplyAppointment' });

export const Reply = z
  .object({
    id: z.uuid(),
    kind: ReplyKind,
    appointment: ReplyAppointment,
    /** Null name in a support session. */
    patient: TaskPatient,
    /** When the patient wrote. */
    at: Stamp,
    /** Null while it is open, as every reply of the list. */
    handled: ReplyHandled.nullable(),
  })
  .meta({ id: 'Reply' });
export type Reply = z.infer<typeof Reply>;

export const ReplyList = z.object({ items: z.array(Reply) }).meta({ id: 'ReplyList' });
export type ReplyList = z.infer<typeof ReplyList>;

export const messagingReplies = defineContract({
  operationId: 'messagingReplies',
  method: 'GET',
  path: '/messaging/replies',
  summary: 'The branch’s open replies, the soonest appointment first',
  request: { query: TaskBranchQuery },
  responses: { 200: ReplyList, 403: ErrorEnvelope },
});

export const messagingReplyKeep = defineContract({
  operationId: 'messagingReplyKeep',
  method: 'POST',
  path: '/messaging/replies/:id/keep',
  summary: 'Keep the appointment whose patient asked to cancel; no message goes',
  request: { params: MessageSubjectParams, body: TaskCommand },
  // 409 `reply_handled` with who.
  responses: { 200: Reply, 403: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const messagingReplySeen = defineContract({
  operationId: 'messagingReplySeen',
  method: 'POST',
  path: '/messaging/replies/:id/seen',
  summary: 'An unclear or late reply was seen; nothing changes',
  request: { params: MessageSubjectParams, body: TaskCommand },
  // 409 `reply_handled` with who.
  responses: { 200: Reply, 403: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
