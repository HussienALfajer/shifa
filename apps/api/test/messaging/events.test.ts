// Spec A-09 criteria 5, 6, 35, 51 (slice A-09-03; the screen contract's «رسائل المرضى» rows): the
// events and their switches, with what waits of each; wordings refused by reason, saved as a new
// version, used from then on and brought back; two members and a repeated command; the owner's
// alone, read by a support session without changing anything.
import { randomUUID } from 'node:crypto';
import {
  CLINIC_EVENTS,
  MessageWordings,
  MessagingEvents,
  ORIGINAL_WORDINGS,
  PLACEHOLDER_WORDS,
} from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { dayWords } from '../../src/modules/messaging/engine/content.ts';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { damascusDay } from '../../src/modules/usage/index.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { errorCode, tenantAuditRows } from '../team/support.ts';
import {
  call,
  type EngineWorld,
  engineWorld,
  eventsOf,
  messageOf,
  person,
  slotFor,
  switched,
  textsTo,
} from './engine-support.ts';

let w: EngineWorld;
const url = (event: string, rest = '') => `/messaging/events/${event}${rest}`;

beforeAll(async () => {
  w = await engineWorld(2026_12_24_34);
}, 180_000);
afterAll(async () => {
  await w.close();
});

const wordings = async (event: string) =>
  MessageWordings.parse(
    (await call(w.app, 'GET', url(event, '/wordings'), w.linked.owner.cookie)).json(),
  );
const save = (event: string, items: string[], expectVersion: number, commandId = randomUUID()) =>
  call(w.app, 'PUT', url(event, '/wordings'), w.linked.owner.cookie, {
    commandId,
    items,
    expectVersion,
  });
const restore = (event: string, expectVersion: number) =>
  call(w.app, 'POST', url(event, '/wordings/restore'), w.linked.owner.cookie, {
    commandId: randomUUID(),
    expectVersion,
  });

describe('the events', () => {
  // First: a grant opens near the database's own time, and the clock moves on below.
  it('and wordings are read by a support session, which changes nothing', async () => {
    const { tab } = await supportTabOn(w, w.linked);
    expect((await call(w.app, 'GET', '/messaging/events', tab)).statusCode).toBe(200);
    expect((await call(w.app, 'GET', url('booked', '/wordings'), tab)).statusCode).toBe(200);
    const commandId = randomUUID();
    const writes = [
      ['PUT', url('booked'), { commandId, on: false, expectVersion: 1 }],
      ['PUT', url('booked', '/wordings'), { commandId, items: ['نص'], expectVersion: 1 }],
      ['POST', url('booked', '/wordings/restore'), { commandId, expectVersion: 1 }],
    ] as const;
    for (const [method, path, body] of writes) {
      expect((await call(w.app, method, path, tab, body)).statusCode, path).toBe(403);
    }
  });

  it('are listed with their switch and what waits, all on but the two hours before', async () => {
    const p = await person(w);
    await slotFor(w, p.id, 4, '09:00');
    const seen = MessagingEvents.parse(await eventsOf(w));
    // The answers to online requests are not switched here (A-11a-04).
    expect(seen.items.map((i) => i.event)).toEqual([...CLINIC_EVENTS]);
    expect(seen.items.filter((i) => !i.on).map((i) => i.event)).toEqual(['reminder_soon']);
    expect(seen.items.filter((i) => i.lockedOn).map((i) => i.event)).toEqual([
      'moved',
      'cancelled',
    ]);
    expect(seen.items.find((i) => i.event === 'reminder')?.waiting).toBe(1);
    expect(seen).toMatchObject({ whatsapp: 'linked', quiet: { from: '21:00', to: '08:00' } });
    expect(seen.items.find((i) => i.event === 'booked')?.wordings).toBe(
      ORIGINAL_WORDINGS.booked.length,
    );
    await w.drain();
  });

  it('are switched on the version seen, once for one command, and audited', async () => {
    const { version } = await eventsOf(w);
    const body = { commandId: randomUUID(), on: false, expectVersion: version };
    const send = () => call(w.app, 'PUT', url('booked'), w.linked.owner.cookie, body);
    const first = await send();
    expect(first.statusCode, first.body).toBe(200);
    expect(MessagingEvents.parse(first.json()).version).toBeGreaterThan(version);
    expect((await send()).json()).toEqual(first.json());
    const stale = await call(w.app, 'PUT', url('delay'), w.linked.owner.cookie, {
      ...body,
      commandId: randomUUID(),
    });
    expect([stale.statusCode, errorCode(stale)]).toEqual([409, 'stale']);
    const rows = (await tenantAuditRows(w.linked.clinicId)).filter(
      (r) => r.event === 'messaging.event_switched',
    );
    expect(rows.map((r) => r.data)).toEqual([{ event: 'booked', on: false }]);

    const p = await person(w);
    await slotFor(w, p.id, 4, '09:10');
    await w.drain();
    expect(textsTo(w, p.phone)).toEqual([]);
    await switched(w, 'booked', true);
  });

  it('are the owner’s alone', async () => {
    for (const { cookie } of [w.desk, w.doctor]) {
      expect((await call(w.app, 'GET', '/messaging/events', cookie)).statusCode).toBe(403);
      const res = await call(w.app, 'GET', url('booked', '/wordings'), cookie);
      expect(res.statusCode).toBe(403);
    }
  });
});

describe('the wordings', () => {
  const good = ORIGINAL_WORDINGS.booked;
  const word = (key: keyof typeof PLACEHOLDER_WORDS) => `{${PLACEHOLDER_WORDS[key]}}`;

  it.each([
    [
      'without a value it must hold',
      'placeholder_missing',
      (t: string) => t.replace(word('time'), ''),
    ],
    ['with a link', 'link_not_allowed', (t: string) => `${t} www.example.com`],
    ['with a short link', 'link_not_allowed', (t: string) => `${t} bit.ly/x`],
    [
      'with a value of another event',
      'unknown_placeholder',
      (t: string) => `${t} ${word('new_time')}`,
    ],
    ['with braces of nothing', 'unknown_placeholder', (t: string) => `${t} {المبلغ}`],
    ['over 500 characters', 'too_long', (t: string) => t + 'ا'.repeat(500)],
  ])('are refused %s, naming the one at fault', async (_name, reason, spoil) => {
    const res = await save('booked', [good[0] ?? '', spoil(good[1] ?? ''), good[2] ?? ''], 0);
    expect(res.statusCode).toBe(400);
    const { details } = res.json<{ error: { details: unknown } }>().error;
    expect(details).toEqual([{ path: 'body.items.1', code: 'custom', reason }]);
    expect((await wordings('booked')).version).toBe(0);
  });

  it('are three to five', async () => {
    expect((await save('booked', good.slice(0, 2), 0)).statusCode).toBe(400);
    expect((await save('booked', [...good, ...good], 0)).statusCode).toBe(400);
  });

  it('saved are what leaves from then on; the originals come back', async () => {
    const seen = await wordings('booked');
    expect(seen).toMatchObject({ version: 0, items: seen.original });
    expect(seen.sample.map((s) => s.key)).toEqual(seen.placeholders.map((p) => p.key));
    // The sample's appointment is always tomorrow, never a date typed in the code.
    const today = damascusDay(w.clock.now());
    expect(seen.sample.find((s) => s.key === 'day')?.value).toBe(
      dayWords(addDays(today, 1), today),
    );
    const own = good.map((t) => `نص العيادة. ${t}`);
    const commandId = randomUUID();
    const saved = await save('booked', own, 0, commandId);
    expect(saved.statusCode, saved.body).toBe(200);
    expect((await save('booked', own, 0, commandId)).json()).toMatchObject({ version: 1 });
    expect(errorCode(await save('booked', own, 0))).toBe('stale');
    expect(errorCode(await save('moved', own, 0, commandId))).toBe('command_id_taken');

    const p = await person(w);
    await slotFor(w, p.id, 4, '09:20');
    await w.drain();
    expect(textsTo(w, p.phone)[0]).toMatch(/^نص العيادة\. /);
    expect((await messageOf(p.id, 'booked')).wordingVersion).toBe(1);

    const back = MessageWordings.parse((await restore('booked', 1)).json());
    expect(back).toMatchObject({ version: 2, items: [...good] });
    expect(errorCode(await restore('booked', 1))).toBe('stale');
    const audited = (await tenantAuditRows(w.linked.clinicId)).filter((r) =>
      r.event.startsWith('messaging.wordings'),
    );
    expect(audited.map((r) => r.event)).toEqual([
      'messaging.wordings_saved',
      'messaging.wordings_restored',
    ]);
    expect(JSON.stringify(audited)).not.toContain('نص العيادة');
  });

  it('take turns between messages', async () => {
    const seen = new Set<number | null>();
    for (let i = 0; i < 12 && seen.size < 2; i += 1) {
      const p = await person(w);
      await slotFor(
        w,
        p.id,
        6,
        `${String(9 + Math.floor(i / 6)).padStart(2, '0')}:${String(i % 6)}0`,
      );
      await w.drain();
      seen.add((await messageOf(p.id, 'booked')).wordingIndex);
    }
    expect(seen.size).toBe(2);
  });
});
