// Spec A-09 criteria 10, 14, 16, 19, 32, 46 (slice A-09-03; ADR-0036, ADR-0064): every message ends
// sent, as a member's task or dropped with its reason. What the gateway refuses, leaves unanswered
// or cannot take; a send whose process died; a backlog after a pause; the hour's cap; ticks in any
// order; and what waits when the owner unlinks, the super admin stops, or the clinic is suspended.
import { randomUUID } from 'node:crypto';
import { message, messageAttempt, messagingDaily, tenant, tenantOverride } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  attemptsOf,
  call,
  change,
  type EngineWorld,
  engineWorld,
  HOUR,
  lastKey,
  later,
  MINUTE,
  messageOf,
  messagesOf,
  type Person,
  person,
  slotFor,
  standing,
  su,
  tasksOf,
  textsTo,
  writes,
} from './engine-support.ts';
import { CLINIC_NUMBER, linkBody, stateOf } from './support.ts';

let w: EngineWorld;
let slots = 0;

beforeAll(async () => {
  w = await engineWorld(2026_12_24_32);
}, 180_000);
afterAll(async () => {
  await w.close();
});
afterEach(() => {
  w.clinics.sendMode = 'ok';
  w.clinics.down = false;
});

/** A booking of its own time, five days ahead. */
async function booking(p: Person) {
  slots += 1;
  const minutes = 8 * 60 + slots * 10;
  const pad = (n: number) => String(n).padStart(2, '0');
  return slotFor(w, p.id, 5, `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`);
}

/** Someone whose booking was moved: a move always ends with someone. */
async function moved(): Promise<Person> {
  const p = await person(w);
  const card = await booking(p);
  await su().delete(message).where(eq(message.patientId, p.id));
  slots += 1;
  await change(w, card, { start: new Date(Date.parse(card.start) + 24 * HOUR).toISOString() });
  return p;
}

/** The clinic's counts over every day. */
const counted = async () => {
  const rows = await su()
    .select()
    .from(messagingDaily)
    .where(eq(messagingDaily.tenantId, w.linked.clinicId));
  return {
    sent: rows.reduce((sum, r) => sum + r.sent, 0),
    failed: rows.reduce((sum, r) => sum + r.failed, 0),
  };
};

describe('a send that does not succeed', () => {
  it('refused by the gateway becomes a task, counted, and is not sent again', async () => {
    const p = await moved();
    const before = await counted();
    w.clinics.sendMode = 'fault';
    await w.round();
    w.clinics.sendMode = 'ok';
    await w.drain();
    expect(textsTo(w, p.phone)).toHaveLength(1);
    expect(await tasksOf(p.id)).toEqual([['moved', 'failed', 'open']]);
    expect(await counted()).toEqual({ sent: before.sent, failed: before.failed + 1 });
  });

  it('left unanswered is «ربما وصلت»: never repeated, a member decides', async () => {
    const p = await moved();
    w.clinics.sendMode = 'hang';
    await w.round();
    w.clinics.sendMode = 'ok';
    w.clinics.releaseHung();
    await w.drain();
    expect(textsTo(w, p.phone)).toHaveLength(1);
    expect(await standing(p.id)).toContainEqual(['moved', 'maybe', 'maybe_sent']);
    expect(await tasksOf(p.id)).toEqual([['moved', 'maybe_sent', 'open']]);
  });

  it('refused by WhatsApp pauses the clinic: this one and the next become tasks', async () => {
    const [p, next] = [await moved(), await moved()];
    w.clinics.sendMode = 'error463';
    await w.round();
    w.clinics.sendMode = 'ok';
    expect((await stateOf(w, w.linked)).state).toBe('paused');
    await w.drain();
    const tasks = [...(await tasksOf(p.id)), ...(await tasksOf(next.id))];
    expect(tasks.map(([, reason]) => reason).sort()).toEqual(['failed', 'whatsapp_stopped']);
    const { version } = await stateOf(w, w.linked);
    await later(w, 25 * HOUR);
    const res = await call(w.app, 'POST', '/messaging/whatsapp/resume', w.linked.owner.cookie, {
      commandId: randomUUID(),
      expectVersion: version,
    });
    expect(res.statusCode, res.body).toBe(200);
  });
});

describe('a gateway that is away', () => {
  it('loses nothing: the message waits in its place and leaves when it is back', async () => {
    const p = await moved();
    w.clinics.down = true;
    await w.round();
    expect(await standing(p.id)).toContainEqual(['moved', 'waiting', null]);
    expect((await stateOf(w, w.linked)).state).toBe('gateway_down');
    await later(w, 10 * MINUTE);
    await w.round();
    expect(await tasksOf(p.id)).toEqual([]);
    w.clinics.down = false;
    await w.health();
    await w.drain();
    expect(textsTo(w, p.phone)).toHaveLength(1);
    expect(await attemptsOf((await messageOf(p.id, 'moved')).id)).toHaveLength(1);
  });

  it('for half an hour leaves what is due to members, and nothing leaves twice after', async () => {
    const p = await moved();
    w.clinics.down = true;
    await w.round();
    await later(w, 31 * MINUTE);
    await w.round();
    expect(await tasksOf(p.id)).toEqual([['moved', 'whatsapp_stopped', 'open']]);
    w.clinics.down = false;
    await w.health();
    await w.drain();
    expect(textsTo(w, p.phone)).toEqual([]);
  });

  it('whose process died mid-send leaves «ربما وصلت» after two minutes', async () => {
    const p = await moved();
    const row = await messageOf(p.id, 'moved');
    const now = w.clock.now();
    await su()
      .update(message)
      .set({ state: 'sending', channel: 'whatsapp', updatedAt: now })
      .where(eq(message.id, row.id));
    await su().insert(messageAttempt).values({
      tenantId: w.linked.clinicId,
      messageId: row.id,
      channel: 'whatsapp',
      state: 'waiting',
      phoneE164: p.phone,
      startedAt: now,
    });
    const other = await moved();
    await w.round();
    // One at a time: the other waits for the lost one's end.
    expect(textsTo(w, other.phone)).toEqual([]);
    w.clock.advanceBy(2 * MINUTE + 1000);
    await w.drain();
    expect(await tasksOf(p.id)).toEqual([['moved', 'maybe_sent', 'open']]);
    expect(textsTo(w, p.phone)).toEqual([]);
    expect(textsTo(w, other.phone)).toHaveLength(1);
  });
});

describe('a backlog', () => {
  it('of a worker that was off is not sent late', async () => {
    const [news, short] = [await moved(), await person(w)];
    await booking(short);
    await later(w, 7 * HOUR);
    const before = w.clinics.sent().length;
    await w.drain();
    expect(await tasksOf(news.id)).toEqual([['moved', 'too_late', 'open']]);
    // A confirmation is nobody's task.
    expect(await standing(short.id)).toContainEqual(['booked', 'dropped', 'too_late']);
    expect(await tasksOf(short.id)).toEqual([]);
    expect(w.clinics.sent().length).toBe(before);
    // Back into the day: the next tests begin in the morning.
    await later(w, 17 * HOUR);
  });
});

describe('the pace', () => {
  it('is one send at a time, 20 to 60 seconds apart, 30 an hour', async () => {
    const people = [await moved(), await moved()];
    await w.round();
    const first = w.clinics.sent().length;
    await w.round();
    w.clock.advanceBy(19_000);
    await w.round();
    expect(w.clinics.sent().length).toBe(first);
    w.clock.advanceBy(42_000);
    await w.round();
    expect(w.clinics.sent().length).toBe(first + 1);

    const last = await moved();
    const now = w.clock.now();
    const { id } = await messageOf(people[0]?.id ?? '', 'moved');
    await su()
      .insert(messageAttempt)
      .values(
        Array.from({ length: 30 }, (_, i) => ({
          tenantId: w.linked.clinicId,
          messageId: id,
          channel: 'whatsapp' as const,
          state: 'sent' as const,
          phoneE164: CLINIC_NUMBER,
          startedAt: new Date(now.getTime() - i * MINUTE),
          sentAt: now,
        })),
      );
    expect((await stateOf(w, w.linked)).roomThisHour).toBe(0);
    await w.drain();
    expect(textsTo(w, last.phone)).toEqual([]);
    await later(w, HOUR);
    await w.drain();
    expect(textsTo(w, last.phone)).toHaveLength(1);
  });
});

describe('ticks', () => {
  const ack = (key: string, n: number) => w.clinics.ack(w.linked.session, key, n);
  const state = async (p: Person) => (await messageOf(p.id, 'moved')).state;

  it('move a message forward only, in any order', async () => {
    const p = await moved();
    await w.drain();
    const key = lastKey(w, p.phone);
    await ack(key, 1);
    expect(await state(p)).toBe('sent');
    await ack(key, 3);
    expect(await state(p)).toBe('read');
    await ack(key, 2);
    await ack(key, -1);
    expect(await state(p)).toBe('read');
    expect(await tasksOf(p.id)).toEqual([]);
  });

  it('take back «لم تصل» when the phone answers after the error, and close its task', async () => {
    const p = await moved();
    await w.drain();
    const key = lastKey(w, p.phone);
    await ack(key, -1);
    expect(await tasksOf(p.id)).toEqual([['moved', 'failed', 'open']]);
    await ack(key, 2);
    expect(await state(p)).toBe('delivered');
    expect(await tasksOf(p.id)).toEqual([['moved', 'failed', 'closed']]);
  });
});

describe('sending that ends', () => {
  it('for a person who writes «إيقاف»: later news is a call, nothing more leaves', async () => {
    const p = await person(w);
    const card = await booking(p);
    await w.drain();
    await writes(w, p.phone, 'إيقاف');
    const before = textsTo(w, p.phone).length;
    slots += 1;
    await change(w, card, { cancel: true });
    await w.drain();
    expect(textsTo(w, p.phone)).toHaveLength(before);
    expect(await tasksOf(p.id)).toEqual([['cancelled', 'opted_out', 'open']]);
  });

  it('when the super admin stops the clinic: what is due becomes tasks, counted', async () => {
    const p = await moved();
    const stop = (stopped: boolean, expectVersion: number) =>
      call(w.app, 'PUT', `/platform/clinics/${w.linked.clinicId}/messaging/stop`, w.admin.cookie, {
        commandId: randomUUID(),
        expectVersion,
        stopped,
        reason: stopped ? 'سبب تجريبي' : null,
      });
    const res = await stop(true, 0);
    expect(res.json<{ movedToTasks: number }>().movedToTasks).toBe(1);
    expect(await tasksOf(p.id)).toEqual([['moved', 'whatsapp_stopped', 'open']]);
    const seen = await call(
      w.app,
      'GET',
      `/platform/clinics/${w.linked.clinicId}/messaging`,
      w.admin.cookie,
    );
    const { days } = seen.json<{ days: { date: string; sent: number; failed: number }[] }>();
    const total = days.reduce((sum, d) => sum + d.sent, 0);
    expect(total).toBeGreaterThan(5);
    expect((await stop(false, 1)).statusCode).toBe(200);
  });

  it('when the feature is taken away, or the clinic suspended', async () => {
    const p = await moved();
    const { clinicId } = w.linked;
    await su().insert(tenantOverride).values({
      tenantId: clinicId,
      key: 'messaging.whatsapp',
      value: false,
      reason: 'سبب تجريبي للاختبار',
      setBy: randomUUID(),
    });
    w.clock.advanceBy(2 * MINUTE);
    await w.drain();
    expect(await tasksOf(p.id)).toEqual([['moved', 'whatsapp_stopped', 'open']]);
    await su().delete(tenantOverride).where(eq(tenantOverride.tenantId, clinicId));
    w.clock.advanceBy(2 * MINUTE);

    const q = await moved();
    await su().update(tenant).set({ status: 'suspended' }).where(eq(tenant.id, clinicId));
    await w.drain();
    expect(await standing(q.id)).toContainEqual(['moved', 'dropped', 'clinic_suspended']);
    expect(await tasksOf(q.id)).toEqual([]);
    await su().update(tenant).set({ status: 'active' }).where(eq(tenant.id, clinicId));
  });

  it('when the owner unlinks: the answer says how many are now by hand', async () => {
    const [p, waits] = [await moved(), await person(w)];
    await booking(waits);
    const { version, waiting } = await stateOf(w, w.linked);
    expect(waiting).toBe(2);
    const res = await call(w.app, 'DELETE', '/messaging/whatsapp', w.linked.owner.cookie, {
      expectVersion: version,
    });
    expect(res.json<{ movedToTasks: number }>().movedToTasks).toBe(1);
    expect(await tasksOf(p.id)).toEqual([['moved', 'whatsapp_stopped', 'open']]);
    // Its reminder keeps its day: the clinic may have linked a number by then.
    expect(await standing(waits.id)).toContainEqual(['reminder', 'waiting', null]);

    // A number linked anew sends to nobody who did not write to it.
    await call(w.app, 'POST', '/messaging/whatsapp/link', w.linked.owner.cookie, linkBody());
    await w.clinics.scan(w.linked.session, '+963980077005');
    const before = textsTo(w, p.phone).length;
    const again = await moved();
    await w.drain();
    expect(textsTo(w, p.phone)).toHaveLength(before);
    expect(textsTo(w, again.phone)).toHaveLength(1);
    await writes(w, waits.phone, 'مرحبا');
  });
});

describe('a year later', () => {
  it('messages are forgotten, and the days’ counts stay', async () => {
    const p = await moved();
    await w.drain();
    const { sent } = await counted();
    await su()
      .update(message)
      .set({
        endsAt: new Date(w.clock.now().getTime() - 366 * 24 * HOUR),
      })
      .where(eq(message.patientId, p.id));
    // Someone's message is due, so the clinic is looked at.
    await moved();
    await w.drain();
    expect(await messagesOf(p.id)).toEqual([]);
    expect((await counted()).sent).toBe(sent + 1);
  });
});
