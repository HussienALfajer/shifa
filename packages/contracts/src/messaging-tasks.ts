// «رسائل بانتظار الإرسال» and «متابعات لم تُحجز» (spec A-09 criteria 9, 20-22, 36, 37, 39, 53; slice
// A-09-04; the screen contract's `Task`): what did not go by itself, for a member to send from their
// own WhatsApp, or to call. Names, phones and texts are null in a support session; an installment's
// row exists only for `billing.view`.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import {
  MessageHead,
  MessageSubjectParams,
  OptInState,
  SendMessageAgain,
  TaskReasonKey,
} from './messaging-history.ts';
import { MessageEvent, MessageState } from './messaging-texts.ts';
import { WhatsAppStateName } from './messaging-whatsapp.ts';
import { CalendarDate } from './patient-input.ts';

const Stamp = z.iso.datetime();
const count = z.int().min(0);
const version = z.int().min(0);
const Cursor = z.string().min(1).max(200);

export const FOLLOW_UP_RULES = {
  /** An unbooked follow-up is listed from so many days before its date to so many after it. */
  daysBefore: 3,
  daysAfter: 14,
  /** Reminded, the patient is not reminded again for so many days. */
  againAfterDays: 4,
  remindMax: 50,
} as const;

export const TaskPatient = z
  .object({ id: z.uuid(), name: z.string().nullable() })
  .meta({ id: 'TaskPatient' });

export const TaskAppointment = z
  .object({
    id: z.uuid(),
    /** A number's expected time, else the booked time. */
    startsAt: Stamp,
    doctorName: z.string().nullable(),
  })
  .meta({ id: 'TaskAppointment' });

export const TaskHolder = z
  .object({ memberId: z.uuid(), name: z.string().nullable(), at: Stamp })
  .meta({ id: 'TaskHolder' });

/** What this member may do with the row now; one that another took may only be taken over. */
export const TaskAction = z
  .enum(['open', 'done', 'dismiss', 'take_over', 'reopen'])
  .meta({ id: 'TaskAction' });
export type TaskAction = z.infer<typeof TaskAction>;

export const Task = z
  .object({
    /** Of a `no_reply` row nobody touched, its message's id: the routes take both. */
    id: z.uuid(),
    event: MessageEvent,
    reason: TaskReasonKey,
    patient: TaskPatient,
    phone: z.string().nullable(),
    appointment: TaskAppointment.nullable(),
    /** The day a follow-up or an installment is due. */
    dueDate: CalendarDate.nullable(),
    /** The message as it would be sent now; null for a call and in a support session. */
    text: z.string().nullable(),
    /** WhatsApp is no use: they stopped messages, or no time is left. */
    callOnly: z.boolean(),
    taken: TaskHolder.nullable(),
    closesAt: Stamp,
    version,
    allowed: z.array(TaskAction),
  })
  .meta({ id: 'Task' });
export type Task = z.infer<typeof Task>;

export const TaskFilter = z
  .enum(['all', 'whatsapp', 'call', 'no_reply'])
  .meta({ id: 'TaskFilter' });
export type TaskFilter = z.infer<typeof TaskFilter>;

export const TaskListQuery = z
  .object({ branchId: z.uuid(), filter: TaskFilter.optional(), cursor: Cursor.optional() })
  .meta({ id: 'TaskListQuery' });
export type TaskListQuery = z.infer<typeof TaskListQuery>;

/** `no_reply` is apart: in neither `all` nor the menu's count. */
export const TaskCounts = z
  .object({ all: count, whatsapp: count, call: count, no_reply: count })
  .meta({ id: 'TaskCounts' });

export const TaskList = z
  .object({
    /** The soonest appointment or due day first. */
    items: z.array(Task),
    counts: TaskCounts,
    whatsapp: WhatsAppStateName,
    nextCursor: Cursor.nullable(),
  })
  .meta({ id: 'TaskList' });
export type TaskList = z.infer<typeof TaskList>;

export const TaskBranchQuery = z.object({ branchId: z.uuid() }).meta({ id: 'TaskBranchQuery' });

export const TaskCount = z.object({ count }).meta({ id: 'TaskCount' });
export type TaskCount = z.infer<typeof TaskCount>;

export const TakeTask = z
  .strictObject({ expectVersion: version, takeOver: z.boolean().optional() })
  .meta({ id: 'TakeTask' });
export type TakeTask = z.infer<typeof TakeTask>;

export const TaskWay = z.enum(['whatsapp', 'call']).meta({ id: 'TaskWay' });
export type TaskWay = z.infer<typeof TaskWay>;

export const FinishTask = z
  .strictObject({ commandId: z.uuid(), way: TaskWay })
  .meta({ id: 'FinishTask' });
export type FinishTask = z.infer<typeof FinishTask>;

export const TaskCommand = z.strictObject({ commandId: z.uuid() }).meta({ id: 'TaskCommand' });
export type TaskCommand = z.infer<typeof TaskCommand>;

/** What sending again became: a message that waits, or a member's task. */
export const MessageSentAgain = z
  .object({ message: MessageHead, task: Task.nullable() })
  .meta({ id: 'MessageSentAgain' });
export type MessageSentAgain = z.infer<typeof MessageSentAgain>;

export const FollowUpReminder = z
  .object({ at: Stamp, state: MessageState })
  .meta({ id: 'FollowUpReminder' });

export const UnbookedFollowUp = z
  .object({
    visitId: z.uuid(),
    patient: TaskPatient,
    /** «ملف 1042» and the phone, for booking and calling from the row; null in a support session. */
    fileNumber: z.int().positive().nullable(),
    phone: z.string().nullable(),
    doctorId: z.uuid(),
    doctorName: z.string().nullable(),
    date: CalendarDate,
    /** Days past the date; below zero while it is still ahead. */
    overdueDays: z.int(),
    optIn: OptInState,
    lastReminder: FollowUpReminder.nullable(),
    /** A reminder of the last days still counts: no other goes yet. */
    remindable: z.boolean(),
  })
  .meta({ id: 'UnbookedFollowUp' });
export type UnbookedFollowUp = z.infer<typeof UnbookedFollowUp>;

export const FollowUpListQuery = z
  .object({ branchId: z.uuid(), cursor: Cursor.optional() })
  .meta({ id: 'FollowUpListQuery' });
export type FollowUpListQuery = z.infer<typeof FollowUpListQuery>;

export const FollowUpList = z
  .object({
    items: z.array(UnbookedFollowUp),
    total: count,
    /** The clinic's switch of the follow-up's message. */
    eventOn: z.boolean(),
    nextCursor: Cursor.nullable(),
  })
  .meta({ id: 'FollowUpList' });
export type FollowUpList = z.infer<typeof FollowUpList>;

export const RemindFollowUps = z
  .strictObject({
    commandId: z.uuid(),
    visitIds: z.array(z.uuid()).min(1).max(FOLLOW_UP_RULES.remindMax),
  })
  .meta({ id: 'RemindFollowUps' });
export type RemindFollowUps = z.infer<typeof RemindFollowUps>;

/** `booked`: no longer among the unbooked, whatever became of it. */
export const FollowUpSkipReason = z
  .enum(['booked', 'reminded_recently', 'opted_out', 'event_off'])
  .meta({ id: 'FollowUpSkipReason' });
export type FollowUpSkipReason = z.infer<typeof FollowUpSkipReason>;

export const FollowUpSkipped = z
  .object({ visitId: z.uuid(), reason: FollowUpSkipReason })
  .meta({ id: 'FollowUpSkipped' });

export const FollowUpsReminded = z
  .object({
    /** They leave by themselves. */
    queued: count,
    /** They became tasks: a member sends them. */
    manual: count,
    skipped: z.array(FollowUpSkipped),
  })
  .meta({ id: 'FollowUpsReminded' });
export type FollowUpsReminded = z.infer<typeof FollowUpsReminded>;

export const messagingTasks = defineContract({
  operationId: 'messagingTasks',
  method: 'GET',
  path: '/messaging/tasks',
  summary: 'The branch’s messages that wait for a member, soonest first',
  request: { query: TaskListQuery },
  responses: { 200: TaskList, 403: ErrorEnvelope },
});

export const messagingTasksCount = defineContract({
  operationId: 'messagingTasksCount',
  method: 'GET',
  path: '/messaging/tasks/count',
  summary: 'How many messages of the branch wait for a member',
  background: true,
  request: { query: TaskBranchQuery },
  responses: { 200: TaskCount, 403: ErrorEnvelope },
});

export const messagingTaskTake = defineContract({
  operationId: 'messagingTaskTake',
  method: 'PUT',
  path: '/messaging/tasks/:id/taken',
  summary: 'Take a task before opening WhatsApp, or take it over',
  request: { params: MessageSubjectParams, body: TakeTask },
  // 409 `taken` with who and when, `task_closed`, `stale`.
  responses: { 200: Task, 403: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const messagingTaskRelease = defineContract({
  operationId: 'messagingTaskRelease',
  method: 'DELETE',
  path: '/messaging/tasks/:id/taken',
  summary: 'Give a task back: it was not sent',
  request: { params: MessageSubjectParams },
  // 409 `taken` by another, `task_closed`.
  responses: { 200: Task, 403: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const messagingTaskDone = defineContract({
  operationId: 'messagingTaskDone',
  method: 'POST',
  path: '/messaging/tasks/:id/done',
  summary: 'A member sent it from their WhatsApp, or called',
  request: { params: MessageSubjectParams, body: FinishTask },
  // 409 `taken` by another, `task_closed`.
  responses: { 200: Task, 403: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const messagingTaskDismiss = defineContract({
  operationId: 'messagingTaskDismiss',
  method: 'POST',
  path: '/messaging/tasks/:id/dismiss',
  summary: 'The message is not sent',
  request: { params: MessageSubjectParams, body: TaskCommand },
  // 409 `taken` by another, `task_closed`.
  responses: { 200: Task, 403: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const messagingTaskReopen = defineContract({
  operationId: 'messagingTaskReopen',
  method: 'POST',
  path: '/messaging/tasks/:id/reopen',
  summary: 'Undo: the task waits again',
  request: { params: MessageSubjectParams, body: TaskCommand },
  // 409 `task_closed`: its time passed, or what it says is no longer so.
  responses: { 200: Task, 403: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const appointmentsSendMessage = defineContract({
  operationId: 'appointmentsSendMessage',
  method: 'POST',
  path: '/appointments/:id/messages',
  summary: 'Send an appointment’s message again; after a doubtful send only as a task',
  request: { params: MessageSubjectParams, body: SendMessageAgain },
  // 409 `already_waiting`, `already_sent`, `not_true_now`.
  responses: { 200: MessageSentAgain, 403: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const messagingFollowUps = defineContract({
  operationId: 'messagingFollowUps',
  method: 'GET',
  path: '/messaging/follow-ups',
  summary: 'The branch’s follow-ups that nobody booked, the earliest date first',
  request: { query: FollowUpListQuery },
  responses: { 200: FollowUpList, 403: ErrorEnvelope },
});

export const messagingFollowUpsRemind = defineContract({
  operationId: 'messagingFollowUpsRemind',
  method: 'POST',
  path: '/messaging/follow-ups/remind',
  summary: 'Remind the patients of these follow-ups',
  request: { body: RemindFollowUps },
  responses: { 200: FollowUpsReminded, 403: ErrorEnvelope },
});
