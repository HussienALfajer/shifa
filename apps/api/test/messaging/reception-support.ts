// Helpers of A-09-04's tests over the engine's world (engine-support.ts): what waits for a member,
// what a member does with it, patients reminded a day before, and their answers.
import { randomUUID } from 'node:crypto';
import {
  type MessageHistory,
  type NoticeList,
  type ReplyList,
  type Task,
  TaskList,
} from '@shifa/contracts';
import { appointment, appointmentEvent, messageReply, notice } from '@shifa/db';
import { and, asc, eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import type { CardBody } from '../appointments/support.ts';
import {
  call,
  type EngineWorld,
  lastKey,
  type Person,
  person,
  slotFor,
  su,
  until,
} from './engine-support.ts';
import { chatOf, type Method } from './support.ts';

// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- the caller names the answer's shape, as `res.json<T>()` does
export const ok = <T>(res: LightMyRequestResponse): T => {
  if (res.statusCode !== 200) throw new Error(`${String(res.statusCode)} ${res.body}`);
  return res.json<T>();
};

/** The status and code of a refusal, and what it carries. */
export const refused = (res: LightMyRequestResponse) => {
  const { error } = res.json<{ error: Record<string, unknown> }>();
  return { ...error, status: res.statusCode };
};

export async function taskList(
  w: EngineWorld,
  cookie = w.desk.cookie,
  filter = 'all',
): Promise<TaskList> {
  const url = `/messaging/tasks?branchId=${w.linked.branchId}&filter=${filter}`;
  return TaskList.parse(ok(await call(w.app, 'GET', url, cookie)));
}

export const taskCount = async (w: EngineWorld, cookie = w.desk.cookie): Promise<number> =>
  ok<{ count: number }>(
    await call(w.app, 'GET', `/messaging/tasks/count?branchId=${w.linked.branchId}`, cookie),
  ).count;

/** The person's row in the list, or undefined. */
export const taskOf = async (
  w: EngineWorld,
  p: Pick<Person, 'id'>,
  filter = 'all',
  cookie = w.desk.cookie,
): Promise<Task | undefined> =>
  (await taskList(w, cookie, filter)).items.find((t) => t.patient.id === p.id);

export const mustTask = async (w: EngineWorld, p: Person, filter = 'all'): Promise<Task> => {
  const task = await taskOf(w, p, filter);
  if (!task) throw new Error('no task');
  return task;
};

export const onTask = (
  w: EngineWorld,
  cookie: string,
  method: Method,
  id: string,
  verb: 'taken' | 'done' | 'dismiss' | 'reopen',
  body?: Record<string, unknown>,
) => call(w.app, method, `/messaging/tasks/${id}/${verb}`, cookie, body);

export const take = (w: EngineWorld, cookie: string, task: Task, takeOver?: boolean) =>
  onTask(w, cookie, 'PUT', task.id, 'taken', {
    expectVersion: task.version,
    ...(takeOver === undefined ? {} : { takeOver }),
  });

export const finish = (
  w: EngineWorld,
  cookie: string,
  id: string,
  way: 'whatsapp' | 'call',
  commandId: string = randomUUID(),
) => onTask(w, cookie, 'POST', id, 'done', { commandId, way });

export const command = (
  w: EngineWorld,
  cookie: string,
  id: string,
  verb: 'dismiss' | 'reopen',
  commandId: string = randomUUID(),
) => onTask(w, cookie, 'POST', id, verb, { commandId });

export interface Reminded extends Person {
  card: CardBody;
}

const pad = (n: number) => String(n).padStart(2, '0');
export const timeAt = (minutes: number): string =>
  `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

/**
 * People booked two days ahead from `from` on, ten minutes apart, and the day after, when their
 * reminder has left: an appointment within 24 hours that nobody answered for.
 */
export async function reminded(
  w: EngineWorld,
  count: number,
  from: string,
  people?: readonly Person[],
): Promise<Reminded[]> {
  const [hours = 0, minutes = 0] = from.split(':').map(Number);
  const start = hours * 60 + minutes;
  const booked: Reminded[] = [];
  for (let i = 0; i < count; i += 1) {
    const p = people?.[i] ?? (await person(w));
    booked.push({ ...p, card: await slotFor(w, p.id, 2, timeAt(start + i * 10)) });
  }
  await w.drain();
  await until(w, 1, timeAt(start + count * 10));
  await w.drain();
  return booked;
}

/** A message to the clinic that quotes `messageId`, or plain. */
export async function says(
  w: EngineWorld,
  phone: string,
  body: string,
  replyTo?: string,
): Promise<void> {
  w.clock.advanceBy(1000);
  await w.clinics.inbound(w.linked.session, {
    from: chatOf(phone),
    body,
    ...(replyTo === undefined ? {} : { replyTo }),
  });
  await w.settled();
}

export const quoteOf = (w: EngineWorld, phone: string): string => lastKey(w, phone);

export async function rowOf(id: string) {
  const [row] = await su().select().from(appointment).where(eq(appointment.id, id));
  if (!row) throw new Error('no appointment');
  return row;
}

export const historyRows = (id: string) =>
  su()
    .select()
    .from(appointmentEvent)
    .where(eq(appointmentEvent.appointmentId, id))
    .orderBy(asc(appointmentEvent.at));

/** `[kind, outcome]` of an appointment's replies, oldest first. */
export const repliesOf = async (id: string) =>
  (
    await su()
      .select()
      .from(messageReply)
      .where(eq(messageReply.appointmentId, id))
      .orderBy(asc(messageReply.at), asc(messageReply.id))
  ).map((r) => [r.kind, r.outcome]);

export const replyList = async (w: EngineWorld, cookie = w.desk.cookie): Promise<ReplyList> =>
  ok(await call(w.app, 'GET', `/messaging/replies?branchId=${w.linked.branchId}`, cookie));

export const replyFor = async (w: EngineWorld, appointmentId: string) => {
  const found = (await replyList(w)).items.find((r) => r.appointment.id === appointmentId);
  if (!found) throw new Error('no reply');
  return found;
};

export const noticesOf = async (w: EngineWorld, cookie: string): Promise<NoticeList> =>
  ok(await call(w.app, 'GET', '/me/notices', cookie));

export const unreadOf = async (w: EngineWorld, cookie: string): Promise<number> =>
  ok<{ unread: number }>(await call(w.app, 'GET', '/me/notices/count', cookie)).unread;

export const noticeRows = (w: EngineWorld, kind: (typeof notice.$inferSelect)['kind']) =>
  su()
    .select()
    .from(notice)
    .where(and(eq(notice.tenantId, w.linked.clinicId), eq(notice.kind, kind)));

export const chartMessages = (w: EngineWorld, cookie: string, patientId: string) =>
  call(w.app, 'GET', `/patients/${patientId}/messages`, cookie);

export const appointmentMessages = async (
  w: EngineWorld,
  id: string,
  cookie = w.desk.cookie,
): Promise<MessageHistory> => ok(await call(w.app, 'GET', `/appointments/${id}/messages`, cookie));

export const sendAgain = (
  w: EngineWorld,
  id: string,
  event: string,
  commandId: string = randomUUID(),
  cookie = w.desk.cookie,
) => call(w.app, 'POST', `/appointments/${id}/messages`, cookie, { commandId, event });
