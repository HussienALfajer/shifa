// Slice A-05-16 part 2 (drawing `A05Sync` `results` and `clean`; spec A-05 criteria 24, 25, 42;
// contract row "After sync"): once the outbox is sent, «العمل دون اتصال» lists what the server
// changed, grouped as drawn: numbers changed («مؤقت 17 ← 19», reprinted one by one or all in one
// job, a row no longer waiting marked and left out), conflicts in plain words with who and when
// («مراجع بدون موعد» for an arrival on an appointment cancelled online; nothing for
// `already_called`), changes the server refused, probable duplicates. Each row stays until
// «تمّت المراجعة»; nothing to review says so.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteStore, enqueue, openStore } from '../src/offline/store.ts';
import { must } from './a03-support.ts';
import { buttonNamed, closeBoard } from './a05-board-bench.tsx';
import {
  at,
  E_BOOKED,
  E_LATE,
  E_SECOND,
  NOW,
  Q_SAMER,
  SAMER,
  ticket,
} from './a05-board-support.ts';
import { atFixtureTime, offlineApi, until } from './a05o-bench.tsx';
import { applied, type CommandResult, commandOf, KEY } from './a05o-support.ts';
import { click, flush, renderShell } from './render.tsx';
import { json } from './support.ts';

const TOKEN = 'p20261203AAAAAAAAAAAAAAAAAAAAAA';
let unmount: (() => Promise<void>) | undefined;
let rendered: Awaited<ReturnType<typeof renderShell>> | undefined;

beforeEach(() => {
  atFixtureTime();
  vi.stubGlobal('print', vi.fn());
});

afterEach(async () => {
  await unmount?.();
  unmount = undefined;
  await closeBoard();
  await deleteStore(KEY);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

type Answer = (commandId: string) => CommandResult;

/** The outbox made offline and the server's answer to each change, in order. */
async function made(changes: [Parameters<typeof commandOf>, Answer][]) {
  const db = await openStore(KEY);
  const answers = new Map<string, Answer>();
  for (const [[type, payload], answer] of changes) {
    const command = commandOf(type, payload);
    answers.set(command.commandId, answer);
    await enqueue(db, command, { number: null });
  }
  db.close();
  const bench = offlineApi();
  bench.api.answers['/api/offline/commands'] = (body) => {
    const sent = body as { commands: { commandId: string }[] };
    return json(200, {
      serverTime: NOW,
      results: sent.commands.map((c) => must(answers.get(c.commandId), 'answer')(c.commandId)),
    });
  };
  rendered = await renderShell('clinic', bench.api, '/queue/offline');
  unmount = rendered.unmount;
  await until(() => document.querySelector('[data-testid="after-sync"]') !== null, 'after sync');
  await flush(100);
  return bench;
}

const section = () => must(document.querySelector<HTMLElement>('[data-testid="after-sync"]'), 's');
const arrive = (appointmentId: string, n: number): Parameters<typeof commandOf> => [
  'arrive',
  { appointmentId, provisionalTicketNumber: n, provisionalToken: TOKEN },
];
const remapped =
  (from: number, to: number): Answer =>
  (id) =>
    applied(id, { remaps: { ticketNumber: { from, to } } });
const conflicted =
  (code: 'cancelled_online' | 'already_called'): Answer =>
  (id) => ({
    ...applied(id),
    outcome: 'conflict',
    conflict: { code, detail: { byName: 'سارة', at: at('10:52'), deviceLabel: 'استقبال-2' } },
  });
const NEXT: Parameters<typeof commandOf> = [
  'next',
  { queueId: Q_SAMER, appointmentId: null, doneAppointmentId: null },
];

describe('«بعد المزامنة»', () => {
  it('groups what the server changed, with the device’s and the server’s times', async () => {
    await made([
      [arrive(E_BOOKED, 17), remapped(17, 19)],
      [arrive(E_LATE, 18), conflicted('cancelled_online')],
      [NEXT, conflicted('already_called')],
      [
        ['recall', { queueId: Q_SAMER }],
        (id) => ({ ...applied(id), outcome: 'rejected', rejected: { code: 'command_id_taken' } }),
      ],
    ]);
    const text = section().textContent;
    expect(text).toContain('أرقام تغيّرت · 1');
    expect(text).toContain('مؤقت 17 ← 19');
    expect(text).toContain('تعارضات · 2');
    expect(text).toContain('أُلغي الموعد قبل الحضور، فلم يُسجَّل الحضور');
    expect(text).toContain('بيد سارة من «استقبال-2» 10:52');
    expect(text).toContain('نُودي من جهاز آخر قبل الرفع؛ لم يُنادَ أحد مرتين');
    expect(text).toContain('تغييرات رفضها الخادم · 1');
    expect(text).toContain('ربما حُفظ من قبل');
    expect(text).toContain('الجهاز 10:40 · الخادم 10:40');
  });

  it('reprints one changed ticket from the server, by its appointment', async () => {
    const bench = await made([[arrive(E_BOOKED, 17), remapped(17, 19)]]);
    bench.api.answers[`/api/queue/entries/${E_BOOKED}/ticket`] = () =>
      json(200, ticket(19, { copy: true }));
    await click(buttonNamed(section(), 'إعادة طباعة'));
    await until(() => document.querySelector('[data-testid="queue-print-tickets"]') !== null, 'p');
    expect(
      must(document.querySelector('[data-testid="queue-print-tickets"]'), 'sheet').textContent,
    ).toContain('19');
  });

  it('reprints all in one job, leaving out a row no longer waiting', async () => {
    const bench = await made([
      [arrive(E_BOOKED, 17), remapped(17, 19)],
      [arrive(E_SECOND, 18), remapped(18, 20)],
    ]);
    bench.api.answers[`/api/queue/entries/${E_BOOKED}/ticket`] = () =>
      json(200, ticket(19, { copy: true }));
    bench.api.answers[`/api/queue/entries/${E_SECOND}/ticket`] = () =>
      json(409, { error: { code: 'not_waiting', message: 'Error' } });
    await click(buttonNamed(section(), 'إعادة طباعة التذاكر المتغيّرة (2)'));
    await until(() => document.querySelector('[data-testid="queue-print-tickets"]') !== null, 'p');
    expect(section().textContent).toContain('لم يعد في الانتظار');
    expect(section().textContent).toContain('إعادة طباعة التذاكر المتغيّرة (1)');
    expect(globalThis.print).toHaveBeenCalledTimes(1);
  });

  it('offers «مراجع بدون موعد» for an arrival cancelled online, opening the drawer', async () => {
    await made([
      [arrive(E_LATE, 18), conflicted('cancelled_online')],
      [NEXT, conflicted('already_called')],
    ]);
    const offers = [...section().querySelectorAll('button')].filter(
      (b) => b.textContent === 'مراجع بدون موعد',
    );
    expect(offers).toHaveLength(1);
    await click(must(offers[0], 'offer'));
    await flush(100);
    const search = must(rendered, 'rendered').router.state.location.search as Record<
      string,
      unknown
    >;
    expect(search['walkIn']).toBe(SAMER.memberId);
    expect(typeof search['patient']).toBe('string');
  });

  it('keeps each row until «تمّت المراجعة», then says nothing is left', async () => {
    await made([
      [arrive(E_BOOKED, 17), remapped(17, 19)],
      [NEXT, conflicted('already_called')],
    ]);
    await click(buttonNamed(section(), 'تمّت المراجعة'));
    await until(() => !section().textContent.includes('مؤقت 17 ← 19'), 'the first reviewed');
    expect(section().textContent).toContain('تعارضات · 1');
    await click(buttonNamed(section(), 'تمّت مراجعة الكل'));
    await until(() => section().textContent.includes('لا شيء للمراجعة'), 'clean');
  });
});
