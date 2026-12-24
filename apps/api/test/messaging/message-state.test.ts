// Spec A-09 criteria 2, 12, 23, 37, 38, 43, 56 (slice A-09-04; contract rows of «الرسائل» and
// «الإشعارات»): how each message stands on the chart and the appointment, its text rebuilt on demand,
// reading them audited, sending one again never twice; the bell holds what the member may act on.
import { randomUUID } from 'node:crypto';
import type { MessageHistory, MessageSentAgain, MessageText } from '@shifa/contracts';
import { auditEvent, patientTreatingDoctor } from '@shifa/db';
import { and, eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { setMyPatientsOnly, supportTabOn, viewRows } from '../patients/reads-support.ts';
import { activeMember, addBranch } from '../team/support.ts';
import {
  call,
  change,
  type EngineWorld,
  engineWorld,
  HOUR,
  lastKey,
  later,
  messageOf,
  person,
  slotFor,
  su,
  switched,
  textsTo,
} from './engine-support.ts';
import {
  appointmentMessages,
  chartMessages,
  command,
  mustTask,
  noticesOf,
  ok,
  refused,
  reminded,
  replyFor,
  says,
  sendAgain,
  unreadOf,
} from './reception-support.ts';

let w: EngineWorld;
let second: { cookie: string; membershipId: string };
let elsewhere: { cookie: string };
let assistant: { cookie: string };
let accountant: { cookie: string };
let colleague: { cookie: string };
let tab: string;

beforeAll(async () => {
  w = await engineWorld(2026_12_24_43);
  second = await activeMember(w, w.linked, [{ role: 'receptionist', branchId: null }]);
  assistant = await activeMember(w, w.linked, [{ role: 'assistant', branchId: null }]);
  colleague = await activeMember(w, w.linked, [{ role: 'doctor', branchId: null }]);
  accountant = await activeMember(w, w.linked, [{ role: 'accountant', branchId: null }]);
  const branchId = await addBranch(w.linked.clinicId);
  elsewhere = await activeMember(w, w.linked, [{ role: 'receptionist', branchId }]);
  ({ tab } = await supportTabOn(w, w.linked));
}, 180_000);
afterAll(async () => {
  await w.close();
});
afterEach(() => {
  w.clinics.sendMode = 'ok';
});

const textRes = (id: string, cookie: string) =>
  call(w.app, 'GET', `/messaging/messages/${id}/text`, cookie);

const readNotices = (cookie: string, body: Record<string, unknown>) =>
  call(w.app, 'POST', '/me/notices/read', cookie, body);

describe('how messages stand', () => {
  it('is on the chart and the appointment, newest first, with what the phone said', async () => {
    const p = await person(w);
    const card = await slotFor(w, p.id, 5, '10:10');
    const other = await slotFor(w, p.id, 6, '10:10');
    const waiting = await appointmentMessages(w, card.id);
    expect(waiting.items.map((m) => [m.event, m.state]).sort()).toEqual([
      ['booked', 'waiting'],
      ['reminder', 'waiting'],
    ]);
    expect(waiting.items.every((m) => m.dueAt !== null)).toBe(true);
    await w.drain();
    const key = lastKey(w, p.phone);
    await w.clinics.ack(w.linked.session, key, 2);
    await w.settled();
    const chart = ok<MessageHistory>(await chartMessages(w, w.desk.cookie, p.id));
    expect(chart.optIn).toMatchObject({ state: 'on', charts: 1, phoneVerifiedAt: null });
    expect(chart.items).toHaveLength(4);
    expect(new Set(chart.items.map((m) => m.appointmentId))).toEqual(new Set([card.id, other.id]));
    const told = chart.items.filter((m) => m.event === 'booked');
    expect(told.map((m) => [m.state, m.channel, m.dueAt])).toEqual(
      expect.arrayContaining([
        ['delivered', 'whatsapp', null],
        ['sent', 'whatsapp', null],
      ]),
    );
    expect(JSON.stringify(chart)).not.toContain(p.phone);
  });

  it('is read by whoever sees the chart, audited, and never by an accountant', async () => {
    const p = await person(w);
    const card = await slotFor(w, p.id, 5, '10:20');
    await w.drain();
    ok(await chartMessages(w, assistant.cookie, p.id));
    ok(await call(w.app, 'GET', `/appointments/${card.id}/messages`, assistant.cookie));
    const booked = await messageOf(p.id, 'booked');
    const { text } = ok<MessageText>(await textRes(booked.id, assistant.cookie));
    expect(text).toBe(textsTo(w, p.phone)[0]);
    const views = await viewRows(w.linked, p.id);
    expect(views.filter((v) => v.data['part'] === 'messages')).toHaveLength(3);
    expect((await chartMessages(w, accountant.cookie, p.id)).statusCode).toBe(403);
  });

  it('of a chart that is not theirs a doctor finds nothing', async () => {
    const mine = await person(w);
    const theirs = await person(w);
    await slotFor(w, theirs.id, 5, '10:30');
    await w.drain();
    await su().insert(patientTreatingDoctor).values({
      tenantId: w.linked.clinicId,
      patientId: mine.id,
      memberId: w.doctor.membershipId,
      addedBy: randomUUID(),
    });
    // Booking with the doctor made them the chart's: here it is another's.
    await su().delete(patientTreatingDoctor).where(eq(patientTreatingDoctor.patientId, theirs.id));
    await setMyPatientsOnly(w, w.linked, true);
    expect((await chartMessages(w, w.doctor.cookie, mine.id)).statusCode).toBe(200);
    expect((await chartMessages(w, w.doctor.cookie, theirs.id)).statusCode).toBe(404);
    const { id } = await messageOf(theirs.id, 'booked');
    expect((await textRes(id, w.doctor.cookie)).statusCode).toBe(404);
    await setMyPatientsOnly(w, w.linked, false);
  });

  it('shows a support session states, and no text', async () => {
    const p = await person(w);
    await slotFor(w, p.id, 5, '10:40');
    await w.drain();
    const seen = ok<MessageHistory>(await chartMessages(w, tab, p.id));
    expect(seen.items).toHaveLength(2);
    expect(seen.items.every((m) => m.byName === null)).toBe(true);
    const views = await viewRows(w.linked, p.id);
    const grantId = expect.any(String) as unknown;
    expect(views.at(-1)?.data).toMatchObject({ part: 'messages', grantId });
    expect(refused(await textRes((await messageOf(p.id, 'booked')).id, tab))).toMatchObject({
      status: 403,
      code: 'support_read_only',
    });
  });

  // After the support session's hour: each `drain` moves the clock.
  it('of a colleague’s appointment a doctor finds nothing, though they see the chart', async () => {
    const p = await person(w);
    const card = await slotFor(w, p.id, 5, '10:50');
    await w.drain();
    const { id } = await messageOf(p.id, 'booked');
    const asDoctor = async (cookie: string) => {
      const chart = ok<MessageHistory>(await chartMessages(w, cookie, p.id));
      const appointment = await call(w.app, 'GET', `/appointments/${card.id}/messages`, cookie);
      return [chart.items.length, (await textRes(id, cookie)).statusCode, appointment.statusCode];
    };
    expect(await asDoctor(w.doctor.cookie)).toEqual([2, 200, 200]);
    expect(await asDoctor(colleague.cookie)).toEqual([0, 404, 404]);
  });
});

describe('sending one again', () => {
  it('never tells twice, nor what is not so', async () => {
    const p = await person(w);
    const card = await slotFor(w, p.id, 5, '11:00');
    await w.drain();
    // Never moved, not cancelled; the reminder waits.
    for (const event of ['moved', 'cancelled']) {
      expect(refused(await sendAgain(w, card.id, event))).toMatchObject({
        status: 409,
        code: 'not_true_now',
      });
    }
    expect(refused(await sendAgain(w, card.id, 'reminder'))).toMatchObject({
      status: 409,
      code: 'already_waiting',
    });
    await change(w, card, { start: w.at(6, '11:00') });
    await w.drain();
    expect(refused(await sendAgain(w, card.id, 'moved'))).toMatchObject({
      status: 409,
      code: 'already_sent',
    });
    expect(textsTo(w, p.phone)).toHaveLength(2);
    expect((await sendAgain(w, card.id, 'moved', randomUUID(), elsewhere.cookie)).statusCode).toBe(
      403,
    );
    expect((await sendAgain(w, card.id, 'moved', randomUUID(), assistant.cookie)).statusCode).toBe(
      403,
    );
  });

  it('sends what never left, once per command, unless the clinic switched it off', async () => {
    const p = await person(w, false);
    const card = await slotFor(w, p.id, 5, '11:10');
    await change(w, card, { start: w.at(6, '11:10') });
    await w.drain();
    await switched(w, 'reminder', false);
    expect(refused(await sendAgain(w, card.id, 'reminder'))).toMatchObject({
      code: 'not_true_now',
    });
    await switched(w, 'reminder', true);
    // Put aside while they had written nothing; now they did.
    const task = await mustTask(w, p);
    ok(await command(w, w.desk.cookie, task.id, 'dismiss'));
    await says(w, p.phone, 'مرحبا');
    const commandId = randomUUID();
    const first = ok<MessageSentAgain>(await sendAgain(w, card.id, 'moved', commandId));
    const twice = ok<MessageSentAgain>(await sendAgain(w, card.id, 'moved', commandId));
    expect(twice.message.id).toBe(first.message.id);
    expect(first).toMatchObject({ task: null, message: { state: 'waiting' } });
    // Who asked is kept, once, by ids alone.
    const asked = await su()
      .select({ data: auditEvent.data, requestId: auditEvent.requestId })
      .from(auditEvent)
      .where(and(eq(auditEvent.targetId, card.id), eq(auditEvent.event, 'messaging.sent_again')));
    const requestId = expect.any(String) as unknown;
    expect(asked).toEqual([{ data: { event: 'moved', messageId: first.message.id }, requestId }]);
    await w.drain();
    expect(textsTo(w, p.phone)).toHaveLength(1);
  });

  it('a doubtful one comes back as a task only', async () => {
    const p = await person(w);
    const card = await slotFor(w, p.id, 5, '11:20');
    await w.drain();
    w.clinics.sendMode = 'hang';
    await change(w, card, { start: w.at(6, '11:20') });
    await w.drain();
    await later(w, HOUR);
    await w.drain();
    w.clinics.sendMode = 'ok';
    const row = await messageOf(p.id, 'moved');
    expect(row.state).toBe('maybe');
    const task = await mustTask(w, p);
    expect(task.reason).toBe('maybe_sent');
    const sends = textsTo(w, p.phone).length;
    const again = ok<MessageSentAgain>(await sendAgain(w, card.id, 'moved'));
    expect(again.task?.id).toBe(task.id);
    await w.drain();
    expect(textsTo(w, p.phone)).toHaveLength(sends);
  });
});

describe('the bell', () => {
  it('holds what the member may act on, one row for a kind and a day, read by each', async () => {
    const people = await reminded(w, 3, '13:00');
    const [one, two, three] = people;
    if (!one || !two || !three) throw new Error('nobody');
    await says(w, one.phone, 'إلغاء');
    const single = (await noticesOf(w, w.desk.cookie)).items;
    expect(single).toHaveLength(1);
    expect(single[0]).toMatchObject({
      kind: 'cancel_request',
      count: 1,
      branchId: w.linked.branchId,
      readAt: null,
      handledBy: null,
      subject: { appointmentId: one.card.id, startsAt: one.card.start },
    });
    expect(single[0]?.subject?.patientName).toBeTruthy();

    await says(w, two.phone, 'إلغاء');
    await says(w, three.phone, 'متى الموعد؟');
    const items = (await noticesOf(w, w.desk.cookie)).items;
    expect(items.map((n) => [n.kind, n.count])).toEqual([
      ['unclear_reply', 1],
      ['cancel_request', 2],
    ]);
    expect(items[1]?.subject).toBeNull();
    expect(await unreadOf(w, w.desk.cookie)).toBe(2);

    // Reading the row reads both behind it, for this member alone.
    const id = items[1]?.id ?? '';
    expect(ok<{ unread: number }>(await readNotices(w.desk.cookie, { ids: [id] })).unread).toBe(1);
    expect(await unreadOf(w, second.cookie)).toBe(2);
    expect(
      ok<{ unread: number }>(await readNotices(second.cookie, { upTo: items[0]?.id })).unread,
    ).toBe(0);
    // Nobody else's notices are read or told of.
    expect(
      ok<{ unread: number }>(await readNotices(w.desk.cookie, { ids: [randomUUID()] })).unread,
    ).toBe(1);

    const { id: replyId } = await replyFor(w, one.card.id);
    ok(
      await call(w.app, 'POST', `/messaging/replies/${replyId}/keep`, second.cookie, {
        commandId: randomUUID(),
      }),
    );
    const after = (await noticesOf(w, w.desk.cookie)).items;
    expect(after.filter((n) => n.handledBy !== null)).toHaveLength(1);

    // Whoever cannot act hears nothing.
    for (const cookie of [elsewhere.cookie, w.doctor.cookie, assistant.cookie]) {
      expect((await noticesOf(w, cookie)).items).toEqual([]);
      expect(await unreadOf(w, cookie)).toBe(0);
    }
  });
});
