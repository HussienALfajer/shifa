// Spec A-09 criteria 7, 47, 54 (slice A-09-03; the screen contract's delay rows): who would hear of a
// doctor's delay and how, before anything is written; `notify` needs `messages.send`; the news goes
// before anything else, in the order of the times; a new delay replaces one still waiting; clearing
// tells only those who heard; who cannot be reached in time is named to be called.
import { randomUUID } from 'node:crypto';
import type { DelayAudience, DelayTold, QueueToday } from '@shifa/contracts';
import { QueueDelayResult } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { registered } from '../queue/support.ts';
import { activeMember } from '../team/support.ts';
import {
  call,
  type EngineWorld,
  engineWorld,
  type Member,
  messagesOf,
  type Person,
  person,
  slotFor,
  standing,
  switched,
  tasksOf,
  textsTo,
  until,
  writes,
} from './engine-support.ts';

let w: EngineWorld;
let quietDesk: Member;
let queueId = '';
const p = {} as Record<'near' | 'first' | 'second' | 'silent' | 'stopped' | 'last', Person>;

beforeAll(async () => {
  w = await engineWorld(2026_12_24_33);
  quietDesk = await activeMember(w, w.linked, [{ role: 'assistant', branchId: null }]);
  await registered(w.app, quietDesk.cookie, 'حاسوب المساعدة');
  await registered(w.app, w.desk.cookie, 'حاسوب الاستقبال');
  for (const key of ['near', 'first', 'second', 'stopped', 'last'] as const)
    p[key] = await person(w);
  p.silent = await person(w, false);
  await writes(w, p.stopped.phone, 'إيقاف');
  // Today's shift; it is 10:xx now.
  await slotFor(w, p.near.id, 0, '11:40');
  await slotFor(w, p.first.id, 0, '12:30');
  await slotFor(w, p.second.id, 0, '12:40');
  await slotFor(w, p.silent.id, 0, '12:50');
  await slotFor(w, p.stopped.id, 0, '13:00');
  await slotFor(w, p.last.id, 0, '15:00');
  await until(w, 0, '11:30');
  await w.drain();
  queueId = (await cardNow()).queueId;
}, 180_000);
afterAll(async () => {
  await w.close();
});

async function cardNow() {
  const url = `/queue/today?branchId=${w.linked.branchId}`;
  const res = await call(w.app, 'GET', url, w.linked.owner.cookie);
  const card = res
    .json<QueueToday>()
    .cards.find((c) => c.doctor.memberId === w.doctor.membershipId && c.occurrence.mode === 'slot');
  if (!card) throw new Error(`no card: ${res.body}`);
  return card;
}

const audience = async (minutes: number, cookie = w.linked.owner.cookie) => {
  const res = await call(w.app, 'POST', `/queue/${queueId}/delay/audience`, cookie, { minutes });
  if (res.statusCode !== 200) throw new Error(`audience: ${String(res.statusCode)} ${res.body}`);
  return res.json<DelayAudience>();
};

const command = (extra: object) => ({
  commandId: randomUUID(),
  deviceTime: w.clock.now().toISOString(),
  ...extra,
});
const delay = (body: object, cookie = w.desk.cookie) =>
  call(w.app, 'PUT', `/queue/${queueId}/delay`, cookie, body);
const clear = (body: object) =>
  call(w.app, 'DELETE', `/queue/${queueId}/delay`, w.desk.cookie, body);
const toldOf = (res: { json(): unknown; statusCode: number; body: string }): DelayTold | null => {
  if (res.statusCode !== 200) throw new Error(`delay: ${String(res.statusCode)} ${res.body}`);
  return QueueDelayResult.parse(res.json()).told;
};

describe('before it is recorded', () => {
  it('the audience says who hears by itself, by hand and by a call', async () => {
    const before = await messagesOf(p.first.id);
    const seen = await audience(40);
    expect(seen).toMatchObject({
      total: 6,
      automatic: 3,
      manual: 1,
      call: 2,
      eventOn: true,
      whatsapp: 'linked',
      alreadyTold: 0,
    });
    const ways = new Map(seen.people.map((x) => [x.startsAt.slice(11, 16), x.way]));
    const waysInOrder = [...ways.values()];
    // 11:40 is ten minutes away; «إيقاف» wants no message from anyone.
    expect(waysInOrder).toEqual(['call', 'automatic', 'automatic', 'manual', 'call', 'automatic']);
    expect(seen.text).toContain('12:20');
    expect(await messagesOf(p.first.id)).toEqual(before);
  });

  it('without «إرسال الرسائل» neither names nor text show, and `notify` is refused', async () => {
    const res = await call(w.app, 'POST', `/queue/${queueId}/delay/audience`, quietDesk.cookie, {
      minutes: 40,
    });
    const seen = res.json<DelayAudience>();
    expect(seen).toMatchObject({ total: 6, text: null });
    expect(seen.people.every((x) => x.name === null)).toBe(true);
    expect((await audience(40)).people.every((x) => x.name !== null)).toBe(true);
    for (const member of [quietDesk, w.doctor]) {
      const refused = await delay(command({ minutes: 40, notify: true }), member.cookie);
      expect(refused.statusCode, refused.body).toBe(403);
    }
    expect((await cardNow()).delay).toBeNull();
  });
});

describe('told', () => {
  it('nobody without `notify`', async () => {
    expect(toldOf(await delay(command({ minutes: 20 })))).toBeNull();
    expect((await cardNow()).delay).toMatchObject({ minutes: 20, told: null });
    expect((await standing(p.first.id)).map(([e]) => e)).not.toContain('delay');
  });

  it('with `notify`, once for one command, and the card counts what left', async () => {
    const body = command({ minutes: 40, reason: 'late_start', notify: true });
    const told = toldOf(await delay(body));
    expect(told).toMatchObject({ automatic: 3, manual: 1, call: 2 });
    expect(told?.callList.map((c) => c.phone)).toEqual([p.near.phone, p.stopped.phone]);
    expect(toldOf(await delay(body))).toEqual(told);
    expect((await cardNow()).delay?.told).toEqual({ sent: 0, total: 6, manual: 1, call: 2 });

    // Something else is due as well: the delay goes first, in the order of the times.
    const other = await person(w);
    await slotFor(w, other.id, 4, '09:00');
    const from = w.clinics.sent().length;
    await w.drain();
    const order = w.clinics
      .sent()
      .slice(from)
      .map((c) => String(c.body['chatId']).split('@')[0]);
    expect(order).toEqual([p.first, p.second, p.last, other].map((x) => x.phone.slice(1)));
    expect(textsTo(w, p.first.phone).at(-1)).toContain('13:10');
    expect((await cardNow()).delay?.told).toEqual({ sent: 3, total: 6, manual: 1, call: 2 });
    expect((await audience(50)).alreadyTold).toBe(3);
  });

  it('a delay after it replaces what an earlier one still had waiting', async () => {
    toldOf(await delay(command({ minutes: 60, notify: true })));
    expect(toldOf(await delay(command({ minutes: 90, notify: true })))).toMatchObject({
      automatic: 3,
    });
    await w.drain();
    const texts = textsTo(w, p.last.phone).filter((t) => /1[67]:\d\d/.test(t));
    expect(texts).toHaveLength(1);
    expect(texts[0]).toContain('16:30');
    const delays = (await tasksOf(p.silent.id)).filter(([e]) => e === 'delay');
    expect(delays.map(([, , state]) => state)).toEqual(['closed', 'closed', 'open']);
  });

  it('when it is over, only those who heard of it', async () => {
    const told = toldOf(await clear(command({ notify: true })));
    expect(told?.manual).toBe(0);
    await w.drain();
    expect(await standing(p.last.id)).toContainEqual(['delay_cleared', 'sent', null]);
    expect(textsTo(w, p.last.phone).at(-1)).toContain('15:00');
    expect((await standing(p.silent.id)).map(([e]) => e)).not.toContain('delay_cleared');
    expect((await tasksOf(p.silent.id)).every(([, , state]) => state === 'closed')).toBe(true);
    // One who was told nothing of a new delay is not told that it ended.
    await delay(command({ minutes: 15 }));
    expect(toldOf(await clear(command({ notify: true })))).toMatchObject({ automatic: 0, call: 0 });
  });

  it('nobody while the event is off, and the audience says so', async () => {
    await switched(w, 'delay', false);
    expect(await audience(40)).toMatchObject({ eventOn: false, total: 0, people: [], text: null });
    expect(toldOf(await delay(command({ minutes: 40, notify: true })))).toBeNull();
    await switched(w, 'delay', true);
  });
});
