// Spec A-09 criteria 1–4, 6, 19, 32 (slice A-09-03): a booking, a move and a cancellation told once
// each, by WhatsApp to who wrote to the clinic; reminders; only the last state is ever told; what
// is switched off is dropped; a number says its place and its own time; no text names the type or
// the file number; a merged chart takes its messages along; nothing of a text reaches the log.
import { patient } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { merged } from '../patients/merge-support.ts';
import { errorCode } from '../team/support.ts';
import {
  call,
  change,
  type EngineWorld,
  engineWorld,
  HOUR,
  lastKey,
  later,
  messageOf,
  messagesOf,
  numberFor,
  person,
  slotFor,
  standing,
  su,
  switched,
  tasksOf,
  textsTo,
} from './engine-support.ts';

let w: EngineWorld;

beforeAll(async () => {
  w = await engineWorld(2026_12_24_31);
}, 180_000);
afterAll(async () => {
  await w.close();
});

describe('a booking', () => {
  it('is told once, with its day, time and doctor, and its reminder waits', async () => {
    const p = await person(w);
    await su().update(patient).set({ fileNumber: 987_654 }).where(eq(patient.id, p.id));
    const card = await slotFor(w, p.id, 3, '10:10');
    expect(await standing(p.id)).toEqual([
      ['booked', 'waiting', null],
      ['reminder', 'waiting', null],
    ]);
    await w.drain();
    await w.drain();
    const [text, ...more] = textsTo(w, p.phone);
    expect(more).toEqual([]);
    expect(text).toContain('10:10');
    expect(text).toContain('موظف تجريبي');
    expect(text).toContain('+963211234567');
    // Never what the visit is for, nor which chart it is (criterion 4).
    expect(text).not.toContain(card.type.name);
    expect(text).not.toContain('987654');
    const booked = await messageOf(p.id, 'booked');
    expect(booked).toMatchObject({ state: 'sent', channel: 'whatsapp', wordingVersion: 0 });
    expect((await messageOf(p.id, 'reminder')).dueAt.toISOString()).toBe(w.at(2, '10:10'));
  });

  it('is not told by itself to who never wrote; nobody gets a task of it', async () => {
    const p = await person(w, false);
    await slotFor(w, p.id, 3, '10:20');
    await w.drain();
    expect(textsTo(w, p.phone)).toEqual([]);
    expect(await standing(p.id)).toContainEqual(['booked', 'dropped', 'no_opt_in']);
    expect(await tasksOf(p.id)).toEqual([]);
  });

  it('of a number says the number and the time it is expected at', async () => {
    const p = await person(w);
    const card = await numberFor(w, p.id, 3);
    await w.drain();
    expect(textsTo(w, p.phone)[0]).toContain(`رقم ${String(card.queue?.number)} (نحو 17:00)`);
  });

  it('refused leaves no message', async () => {
    const [one, two] = [await person(w), await person(w)];
    await slotFor(w, one.id, 3, '11:00');
    await expect(slotFor(w, two.id, 3, '11:00')).rejects.toThrow('slot_taken');
    expect(await messagesOf(two.id)).toEqual([]);
  });
});

describe('a change', () => {
  it('replaces what still waited: only the last state is told', async () => {
    const p = await person(w);
    const card = await slotFor(w, p.id, 3, '12:00');
    const moved = await change(w, card, { start: w.at(4, '12:30') });
    await w.drain();
    expect(textsTo(w, p.phone)).toHaveLength(1);
    expect(textsTo(w, p.phone)[0]).toContain('12:30');
    const states = await standing(p.id);
    expect(states).toContainEqual(['booked', 'dropped', 'changed']);
    expect(states).toContainEqual(['moved', 'sent', null]);
    expect(states.filter(([e, s]) => e === 'reminder' && s === 'waiting')).toHaveLength(1);
    expect((await messageOf(p.id, 'reminder')).dueAt.toISOString()).toBe(w.at(3, '12:30'));

    await change(w, moved, { cancel: true });
    await w.drain();
    expect(textsTo(w, p.phone)).toHaveLength(2);
    expect(await standing(p.id)).toContainEqual(['cancelled', 'sent', null]);
    expect((await standing(p.id)).filter(([, s]) => s === 'waiting')).toEqual([]);
  });

  it('to a time it had before is told once more, and its reminder comes back', async () => {
    const p = await person(w);
    const card = await slotFor(w, p.id, 3, '13:00');
    await w.drain();
    const there = await change(w, card, { start: w.at(3, '13:30') });
    await w.drain();
    const back = await change(w, there, { start: w.at(3, '13:00') });
    await w.drain();
    await change(w, back, { start: w.at(3, '13:30') });
    await w.drain();
    expect(textsTo(w, p.phone).map((t) => /13:[03]0/.exec(t)?.[0])).toEqual([
      '13:00',
      '13:30',
      '13:00',
      '13:30',
    ]);
    const reminders = (await messagesOf(p.id)).filter((m) => m.event === 'reminder');
    expect(reminders.map((m) => m.state).sort()).toEqual(['dropped', 'waiting']);
  });

  it('made without the clinic’s number is a member’s task, closed by the next change', async () => {
    const p = await person(w, false);
    const card = await slotFor(w, p.id, 3, '14:00');
    const moved = await change(w, card, { start: w.at(3, '14:30') });
    await w.drain();
    expect(await tasksOf(p.id)).toEqual([['moved', 'no_opt_in', 'open']]);
    await change(w, moved, { cancel: true });
    await w.drain();
    expect(await tasksOf(p.id)).toEqual([
      ['moved', 'no_opt_in', 'closed'],
      ['cancelled', 'no_opt_in', 'open'],
    ]);
  });
});

describe('an event switched off', () => {
  it('drops what waits without a task; on again, the bookings ahead have their reminder', async () => {
    const p = await person(w);
    await slotFor(w, p.id, 5, '10:00');
    const off = await switched(w, 'reminder', false);
    expect(off.statusCode, off.body).toBe(200);
    expect(await standing(p.id)).toContainEqual(['reminder', 'dropped', 'event_off']);
    const quiet = await person(w);
    await slotFor(w, quiet.id, 5, '10:10');
    expect((await standing(quiet.id)).map(([e]) => e)).toEqual(['booked']);
    expect(await tasksOf(p.id)).toEqual([]);

    await switched(w, 'reminder', true);
    for (const id of [p.id, quiet.id]) {
      expect(await standing(id)).toContainEqual(['reminder', 'waiting', null]);
    }
  });

  it('cannot be a move or a cancellation', async () => {
    for (const event of ['moved', 'cancelled']) {
      const res = await switched(w, event, false);
      expect([res.statusCode, errorCode(res)]).toEqual([409, 'event_locked']);
    }
  });
});

describe('a merged chart', () => {
  it('takes its waiting messages along, sent to the kept chart’s phone', async () => {
    const [kept, other] = [await person(w), await person(w)];
    await slotFor(w, other.id, 6, '10:00');
    await merged(w, w.linked.owner.cookie, kept.id, other.id);
    expect(await messagesOf(other.id)).toEqual([]);
    await w.drain();
    expect(textsTo(w, kept.phone)).toHaveLength(1);
    expect(textsTo(w, other.phone)).toEqual([]);
  });
});

describe('the reminder', () => {
  it('leaves a day before, once, and not for an appointment cancelled meanwhile', async () => {
    const [stays, goes] = [await person(w), await person(w)];
    await slotFor(w, stays.id, 2, '15:00');
    const card = await slotFor(w, goes.id, 2, '15:10');
    await w.drain();
    await change(w, card, { cancel: true });
    await w.drain();
    const left = new Date(w.at(1, '15:01')).getTime() - w.clock.now().getTime();
    await later(w, left);
    await w.drain();
    await w.drain();
    expect(textsTo(w, stays.phone)).toHaveLength(2);
    expect(textsTo(w, stays.phone)[1]).toContain('تأكيد');
    expect(textsTo(w, goes.phone)).toHaveLength(2);
    // Read on the phone two hours later.
    await later(w, 2 * HOUR);
    await w.clinics.ack(w.linked.session, lastKey(w, stays.phone), 3);
    expect((await messageOf(stays.id, 'reminder')).state).toBe('read');
  });
});

describe('the log', () => {
  it('holds no text, name or phone of a message', async () => {
    const p = await person(w);
    await slotFor(w, p.id, 7, '10:00');
    await w.drain();
    const [text = ''] = textsTo(w, p.phone);
    const name = (await call(w.app, 'GET', `/patients/${p.id}`, w.linked.owner.cookie)).json<{
      givenName: string;
    }>().givenName;
    expect(text).toContain(name);
    const logs = w.app.logs.text();
    for (const secret of [text, p.phone, p.phone.slice(1), name]) {
      expect(logs).not.toContain(secret);
    }
  });
});
