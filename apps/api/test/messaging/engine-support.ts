// Helpers of the message engine's tests (A-09-03): a clinic whose number is linked and whose branch
// keeps a zone in which it is 10:xx now (out of the quiet hours whenever the tests run), with a
// doctor of slots 08:00–16:00 and a queue 17:00–21:00 every day; patients who wrote to the clinic,
// their bookings, and the worker run by hand: a round, then the time between two sends.
import { randomUUID } from 'node:crypto';
import type { MessagingEvents } from '@shifa/contracts';
import { branch, message, messageAttempt, messageTask, patient } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq } from 'drizzle-orm';
import { MessageEngine } from '../../src/modules/messaging/index.ts';
import { addDays, instantOf, wallClockOf } from '../../src/modules/scheduling/index.ts';
import { booked, type CardBody, EVERY_DAY, typeId } from '../appointments/support.ts';
import { registered } from '../patients/support.ts';
import { queue, setWeek, slot } from '../scheduling/schedule-support.ts';
import { activeMember, type Clinic } from '../team/support.ts';
import {
  call,
  chatOf,
  HOUR,
  later,
  linkedClinic,
  type MessagingWorld,
  type MessagingWorldOptions,
  MINUTE,
  messagingWorld,
} from './support.ts';

/** The zone, without daylight saving, in which it is 10:xx now. `Etc/GMT-3` is three hours ahead. */
export const ZONE = (() => {
  const ahead = 10 - new Date().getUTCHours();
  const offset = ahead < -11 ? ahead + 24 : ahead;
  return offset === 0 ? 'Etc/GMT' : `Etc/GMT${offset > 0 ? '-' : '+'}${String(Math.abs(offset))}`;
})();

export type LinkedClinic = Clinic & { session: string };
export interface Member {
  cookie: string;
  membershipId: string;
}

export interface EngineWorld extends MessagingWorld {
  linked: LinkedClinic;
  doctor: Member;
  desk: Member;
  type: string;
  /** Today on the branch's clock, or `days` after it. */
  day(days?: number): string;
  at(days: number, time: string): string;
  /** One round of the worker, and the sends it began. */
  round(): Promise<void>;
  /** Rounds with the gap between two sends, until nothing more leaves. */
  drain(): Promise<void>;
}

export const su = () => superuserDb(workerDatabaseName());

export async function engineWorld(
  seed: number,
  options: MessagingWorldOptions = {},
): Promise<EngineWorld> {
  const w = await messagingWorld(seed, options);
  const linked = await linkedClinic(w);
  await su()
    .update(branch)
    .set({ timeZone: ZONE, phone: '+963211234567' })
    .where(eq(branch.tenantId, linked.clinicId));
  const engine = w.app.app.get(MessageEngine);
  const doctor = await activeMember(w, linked, [{ role: 'doctor', branchId: null }]);
  const desk = await activeMember(w, linked, [{ role: 'receptionist', branchId: null }]);
  const type = await typeId(w, linked.owner.cookie, { durationMinutes: 10, bufferMinutes: 0 });
  await setWeek(w.app, linked.owner.cookie, doctor.membershipId, {
    branchId: linked.branchId,
    stepMinutes: 10,
    shifts: EVERY_DAY.flatMap((d) => [slot(d, '08:00', '16:00'), queue(d, '17:00', '21:00')]),
  });
  const day = (days = 0) => addDays(wallClockOf(w.clock.now(), ZONE).date, days);
  const round = async () => {
    await engine.run();
    await w.settled();
  };
  return {
    ...w,
    linked,
    doctor,
    desk,
    type,
    day,
    at: (days, time) => instantOf(day(days), time, ZONE).toISOString(),
    round,
    drain: async () => {
      // One idle round may only be the gap after the last send, or a push that went first.
      for (let idle = 0; idle < 2; ) {
        const before = w.clinics.sent().length;
        await round();
        w.clock.advanceBy(61_000);
        idle = w.clinics.sent().length === before ? idle + 1 : 0;
      }
    },
  };
}

export interface Person {
  id: string;
  phone: string;
}

/** A chart; `wrote`: its phone turned the clinic's messages on. */
export async function person(w: EngineWorld, wrote = true): Promise<Person> {
  const chart = await registered(w, w.linked.owner.cookie);
  const phone = await phoneOf(chart.id);
  if (wrote) await writes(w, phone, 'مرحبا');
  return { id: chart.id, phone };
}

async function phoneOf(id: string): Promise<string> {
  const [row] = await su()
    .select({ phone: patient.contactPhone })
    .from(patient)
    .where(eq(patient.id, id));
  if (!row) throw new Error('no chart');
  return row.phone;
}

/** A message from `phone` to the clinic's number. */
export async function writes(w: EngineWorld, phone: string, body: string): Promise<void> {
  w.clock.advanceBy(1000);
  await w.clinics.inbound(w.linked.session, { from: chatOf(phone), body });
  await w.settled();
}

/** A slot of the doctor `days` ahead at `time`, booked by the owner. */
export function slotFor(
  w: EngineWorld,
  patientId: string,
  days: number,
  time: string,
): Promise<CardBody> {
  return booked(w.app, w.linked.owner.cookie, {
    patientId,
    branchId: w.linked.branchId,
    doctorId: w.doctor.membershipId,
    typeId: w.type,
    start: w.at(days, time),
  });
}

/** The next number of the doctor's evening queue `days` ahead. */
export function numberFor(w: EngineWorld, patientId: string, days: number): Promise<CardBody> {
  return booked(w.app, w.linked.owner.cookie, {
    patientId,
    branchId: w.linked.branchId,
    doctorId: w.doctor.membershipId,
    typeId: w.type,
    queue: { date: w.day(days), shiftId: '17:00' },
  });
}

/** The owner moves or cancels a booking; the card after it. */
export async function change(
  w: EngineWorld,
  card: Pick<CardBody, 'id' | 'updatedAt'>,
  to: { start: string } | { cancel: true },
): Promise<CardBody> {
  const cancel = 'cancel' in to;
  const res = await call(
    w.app,
    'POST',
    `/appointments/${card.id}/${cancel ? 'cancel' : 'reschedule'}`,
    w.linked.owner.cookie,
    cancel
      ? { reason: 'patient_request', expectedUpdatedAt: card.updatedAt }
      : {
          start: to.start,
          queue: null,
          doctorId: w.doctor.membershipId,
          typeId: w.type,
          roomId: null,
          overbook: false,
          expectedUpdatedAt: card.updatedAt,
        },
  );
  if (res.statusCode !== 200) throw new Error(`change: ${String(res.statusCode)} ${res.body}`);
  return res.json<CardBody>();
}

/** The texts that left for `phone`, oldest first. */
export const textsTo = (w: EngineWorld, phone: string): string[] =>
  w.clinics
    .sent()
    .filter((c) => c.body['chatId'] === chatOf(phone))
    .map((c) => String(c.body['text']));

/** The last send to `phone`: its id at the gateway. */
export function lastKey(w: EngineWorld, phone: string): string {
  const last = w.clinics.sent().findLast((c) => c.body['chatId'] === chatOf(phone));
  if (last?.messageId === undefined) throw new Error('nothing was sent');
  return last.messageId;
}

/** A person's messages, oldest first. */
export const messagesOf = (patientId: string) =>
  su()
    .select()
    .from(message)
    .where(eq(message.patientId, patientId))
    .orderBy(asc(message.createdAt), asc(message.event));

/** `[event, state, reason]` of a person's messages. */
export const standing = async (patientId: string) =>
  (await messagesOf(patientId)).map((m) => [m.event, m.state, m.reason]);

export const messageOf = async (patientId: string, event: string) => {
  const row = (await messagesOf(patientId)).findLast((m) => m.event === event);
  if (!row) throw new Error(`no ${event} message`);
  return row;
};

export const attemptsOf = (messageId: string) =>
  su()
    .select()
    .from(messageAttempt)
    .where(eq(messageAttempt.messageId, messageId))
    .orderBy(asc(messageAttempt.startedAt));

/** `[event, reason, state]` of the tasks a person's messages became. */
export async function tasksOf(patientId: string) {
  const rows = await su()
    .select({ event: message.event, reason: messageTask.reason, state: messageTask.state })
    .from(messageTask)
    .innerJoin(
      message,
      and(eq(message.id, messageTask.messageId), eq(message.tenantId, messageTask.tenantId)),
    )
    .where(eq(message.patientId, patientId))
    .orderBy(asc(messageTask.createdAt), asc(message.event));
  return rows.map((r) => [r.event, r.reason, r.state]);
}

export async function eventsOf(w: EngineWorld): Promise<MessagingEvents> {
  const res = await call(w.app, 'GET', '/messaging/events', w.linked.owner.cookie);
  if (res.statusCode !== 200) throw new Error(`events: ${String(res.statusCode)} ${res.body}`);
  return res.json<MessagingEvents>();
}

/** The owner switches an event. */
export async function switched(w: EngineWorld, event: string, on: boolean) {
  const { version } = await eventsOf(w);
  return call(w.app, 'PUT', `/messaging/events/${event}`, w.linked.owner.cookie, {
    commandId: randomUUID(),
    on,
    expectVersion: version,
  });
}

/** The clock goes on to `time` of the branch, `days` ahead. */
export async function until(w: EngineWorld, days: number, time: string): Promise<void> {
  const left = new Date(w.at(days, time)).getTime() - w.clock.now().getTime();
  if (left < 0) throw new Error(`already past ${time}`);
  await later(w, left);
}

export { call, HOUR, later, MINUTE };
