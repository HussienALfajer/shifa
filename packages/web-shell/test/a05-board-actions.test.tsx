// Slice A-05-11: the actions of «الدور اليوم» (`A05Board`; screen contract section «الدور اليوم»):
// «التالي» with its undo Toast (I8) and the race (G5), «إنهاء الحالي» (G4), recall (G24), the keys
// F1–F4 (I7), arrival with the ticket dialog, the undo of a no-show, a manual no-show asked once
// (G10), emergency, order and skip, a call by hand. The card menu and the search are in
// a05-board-menu.test.tsx. Every write carries a fresh `commandId` and the device's time; names
// stay in bodies.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  boardApi,
  bodiesOf,
  buttonNamed,
  cardOf,
  choose,
  closeBoard,
  dialog,
  noDialog,
  openBoard,
  pressKey,
  radioWith,
  readAgain,
  toastRegion,
  toasts,
} from './a05-board-bench.tsx';
import {
  BOOKED,
  BOOKED_NAME,
  call,
  E_BOOKED,
  E_FIRST,
  E_GONE,
  E_SECOND,
  entry,
  FIRST,
  FIRST_NAME,
  GONE_NAME,
  IN_ROOM,
  Q_SAMER,
  SAMER,
  SECOND,
  SECOND_NAME,
  samerCard,
  ticket,
  today,
} from './a05-board-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
interface Sent {
  commandId?: unknown;
  deviceTime?: unknown;
  expectVersion?: unknown;
}

afterEach(async () => {
  await closeBoard();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const called = samerCard({
  version: 8,
  inRoom: { ...FIRST, status: 'in_room', inRoomSince: '2026-12-03T07:41:00.000Z' },
  waiting: [SECOND],
});

describe('«التالي»', () => {
  it('calls the number it names, then offers «تراجع» for 8 s', async () => {
    const bench = boardApi();
    const NEXT = `/api/queue/${Q_SAMER}/next`;
    bench.api.answers[NEXT] = () => json(200, { card: called, call: call(13), done: IN_ROOM });
    const UNDO = `/api/queue/calls/${call(13).callId}/undo`;
    bench.api.answers[UNDO] = () => json(200, { card: samerCard({ version: 9 }) });
    await openBoard(bench);
    await click(buttonNamed(cardOf(SAMER.name), 'التالي: 13'));
    await flush(80);
    const sent = bodiesOf(bench.api, `/queue/${Q_SAMER}/next`)[0] as Sent;
    expect(sent.commandId).toMatch(UUID);
    expect(typeof sent.deviceTime).toBe('string');
    expect(sent.expectVersion).toBe(7);
    expect(toasts()).toContain('نُودي الرقم 13 إلى العيادة 3');
    expect(cardOf(SAMER.name).textContent).toContain('التالي: 14');
    await click(buttonNamed(toastRegion(), 'تراجع'));
    await flush(80);
    expect(bench.api.calls).toContain(`POST ${UNDO}`);
    expect(cardOf(SAMER.name).textContent).toContain('التالي: 13');
  });

  it('says when the undo came too late', async () => {
    const bench = boardApi();
    bench.api.answers[`/api/queue/${Q_SAMER}/next`] = () =>
      json(200, { card: called, call: call(13), done: IN_ROOM });
    bench.api.answers[`/api/queue/calls/${call(13).callId}/undo`] = () =>
      errorAnswer(409, 'undo_expired');
    await openBoard(bench);
    await click(buttonNamed(cardOf(SAMER.name), 'التالي: 13'));
    await flush(80);
    await click(buttonNamed(toastRegion(), 'تراجع'));
    await flush(80);
    expect(toasts()).toContain('لم يعد التراجع ممكنًا');
  });

  it('draws the other device’s call when two pressed at once', async () => {
    const bench = boardApi();
    bench.api.answers[`/api/queue/${Q_SAMER}/next`] = () =>
      errorAnswer(409, 'already_called', {
        card: called,
        call: call(13, { byDeviceLabel: 'استقبال-2' }),
      });
    const root = await openBoard(bench);
    await click(buttonNamed(cardOf(SAMER.name), 'التالي: 13'));
    await flush(80);
    expect(root.textContent).toContain('نُودي الرقم 13 من جهاز آخر (استقبال-2) قبل لحظة');
    expect(cardOf(SAMER.name).textContent).toContain('التالي: 14');
    // Read again as it is, it stays; once the card moves on, «قبل لحظة» is no longer true.
    const read = async (version: number) => {
      const cards = [{ ...called, version }];
      bench.day.answer = () => json(200, today({ cards }));
      await readAgain();
      await flush(80);
    };
    await read(called.version);
    expect(root.textContent).toContain('قبل لحظة');
    await read(called.version + 1);
    expect(root.textContent).not.toContain('قبل لحظة');
  });

  it('ends the visit without a call when nobody waits («إنهاء الحالي»)', async () => {
    const bench = boardApi('reception', today({ cards: [samerCard({ waiting: [] })] }));
    bench.api.answers[`/api/queue/${Q_SAMER}/next`] = () =>
      json(200, { card: samerCard({ waiting: [], inRoom: null }), call: null, done: IN_ROOM });
    await openBoard(bench);
    await click(buttonNamed(cardOf(SAMER.name), 'إنهاء الحالي'));
    await flush(80);
    expect(toasts()).toContain('انتهت زيارة الرقم 12');
  });

  it('presses the first card’s «التالي» with F1, and the second’s with F2', async () => {
    const bench = boardApi();
    bench.api.answers[`/api/queue/${Q_SAMER}/next`] = () =>
      json(200, { card: called, call: call(13), done: IN_ROOM });
    await openBoard(bench);
    expect(buttonNamed(cardOf(SAMER.name), 'التالي: 13').getAttribute('aria-keyshortcuts')).toBe(
      'F1',
    );
    await pressKey('F1');
    expect(bodiesOf(bench.api, `/queue/${Q_SAMER}/next`)).toHaveLength(1);
  });

  it('does not press «التالي» with a key while a dialog is open', async () => {
    const bench = boardApi();
    await openBoard(bench);
    await click(buttonNamed(cardOf(SAMER.name), 'تعديل التأخير'));
    await flush(40);
    await pressKey('F1');
    expect(bodiesOf(bench.api, `/queue/${Q_SAMER}/next`)).toHaveLength(0);
  });
});

describe('recall', () => {
  it('calls the patient in the room again', async () => {
    const bench = boardApi();
    const RECALL = `/api/queue/${Q_SAMER}/recall`;
    bench.api.answers[RECALL] = () =>
      json(200, {
        card: samerCard({ inRoom: { ...IN_ROOM, recallCount: 3 } }),
        call: call(12, { recall: true }),
      });
    await openBoard(bench);
    await click(buttonNamed(cardOf(SAMER.name), 'إعادة نداء 12'));
    await flush(80);
    expect((bodiesOf(bench.api, `/queue/${Q_SAMER}/recall`)[0] as Sent).commandId).toMatch(UUID);
    expect(cardOf(SAMER.name).textContent).toContain('أُعيد النداء ×3');
  });

  it('says to wait when the last call was a moment ago', async () => {
    const bench = boardApi();
    bench.api.answers[`/api/queue/${Q_SAMER}/recall`] = () => errorAnswer(429, 'recall_too_soon');
    await openBoard(bench);
    await click(buttonNamed(cardOf(SAMER.name), 'إعادة نداء 12'));
    await flush(80);
    expect(toasts()).toContain('نُودي قبل لحظة؛ أعد النداء بعد ثوانٍ');
  });
});

describe('arrival and no-show', () => {
  it('records «حضر» and offers the ticket to print', async () => {
    const bench = boardApi();
    const ARRIVE = `/api/appointments/${E_BOOKED}/arrive`;
    const arrived = { ...BOOKED, status: 'waiting' as const, ticketNumber: 15, ahead: 2 };
    bench.api.answers[ARRIVE] = () =>
      json(200, { entry: arrived, card: samerCard({ version: 8 }), ticket: ticket(15) });
    const print = vi.fn();
    vi.stubGlobal('print', print);
    await openBoard(bench);
    await click(buttonNamed(cardOf(SAMER.name), `حضر: ${BOOKED_NAME}`));
    await flush(80);
    const sent = bodiesOf(bench.api, `/appointments/${E_BOOKED}/arrive`)[0] as Sent;
    expect(sent.commandId).toMatch(UUID);
    expect(typeof sent.deviceTime).toBe('string');
    const shown = dialog();
    expect(shown.textContent).toContain(`حضر ${BOOKED_NAME} · الرقم 15`);
    await click(buttonNamed(shown, 'طباعة'));
    await flush(40);
    expect(print).toHaveBeenCalledOnce();
  });

  it('closes the ticket without printing', async () => {
    const bench = boardApi();
    bench.api.answers[`/api/appointments/${E_BOOKED}/arrive`] = () =>
      json(200, { entry: BOOKED, card: samerCard(), ticket: ticket(15) });
    await openBoard(bench);
    await click(buttonNamed(cardOf(SAMER.name), `حضر: ${BOOKED_NAME}`));
    await flush(80);
    await click(buttonNamed(dialog(), 'دون طباعة'));
    await flush(40);
    expect(noDialog()).toBe(true);
  });

  it.each([
    ['not_today', 'هذا الموعد ليس اليوم'],
    ['outside_arrival_window', 'لا يُسجَّل الحضور الآن: خارج وقت الفترة'],
  ])('explains a refused arrival (%s)', async (code, words) => {
    const bench = boardApi();
    bench.api.answers[`/api/appointments/${E_BOOKED}/arrive`] = () => errorAnswer(409, code);
    const root = await openBoard(bench);
    await click(buttonNamed(cardOf(SAMER.name), `حضر: ${BOOKED_NAME}`));
    await flush(80);
    expect(root.textContent).toContain(words);
  });

  it('redraws the day when the appointment moved meanwhile', async () => {
    const bench = boardApi();
    bench.api.answers[`/api/appointments/${E_BOOKED}/arrive`] = () =>
      errorAnswer(409, 'invalid_transition', { status: 'cancelled' });
    await openBoard(bench);
    const reads = () => bench.api.calls.filter((c) => c.startsWith('GET /api/queue/today')).length;
    const before = reads();
    await click(buttonNamed(cardOf(SAMER.name), `حضر: ${BOOKED_NAME}`));
    await flush(120);
    expect(reads()).toBeGreaterThan(before);
    expect(toasts()).toContain('تغيّر هذا الموعد: أُلغي');
  });

  it('undoes a no-show the same day («تراجع»)', async () => {
    const bench = boardApi();
    bench.api.answers[`/api/appointments/${E_GONE}/arrive`] = () =>
      json(200, {
        entry: entry(E_GONE, GONE_NAME, { status: 'waiting', ticketNumber: 16 }),
        card: samerCard(),
        ticket: ticket(16),
      });
    await openBoard(bench);
    await click(buttonNamed(cardOf(SAMER.name), `تراجع عن «لم يحضر»: ${GONE_NAME}`));
    await flush(80);
    expect(bodiesOf(bench.api, `/appointments/${E_GONE}/arrive`)).toHaveLength(1);
  });

  it('asks once before a manual no-show', async () => {
    const bench = boardApi();
    bench.api.answers[`/api/appointments/${E_SECOND}/no-show`] = () =>
      json(200, { entry: SECOND, card: samerCard() });
    await openBoard(bench);
    await choose(cardOf(SAMER.name), `إجراءات ${SECOND_NAME}`, 'لم يحضر');
    expect(dialog().textContent).toContain(`تسجيل ${SECOND_NAME} «لم يحضر»؟`);
    expect(dialog().textContent).toContain('سُجّل الحضور، ثم كانت المغادرة قبل الدور.');
    await click(buttonNamed(dialog(), 'لم يحضر'));
    await flush(80);
    expect(bodiesOf(bench.api, `/appointments/${E_SECOND}/no-show`)).toHaveLength(1);
  });

  it('says to call a patient whose doctor wrote, and reads the day again', async () => {
    const bench = boardApi();
    bench.api.answers[`/api/appointments/${E_SECOND}/no-show`] = () =>
      errorAnswer(409, 'visit_written');
    await openBoard(bench);
    const reads = () => bench.api.calls.filter((c) => c.startsWith('GET /api/queue/today')).length;
    const before = reads();
    await choose(cardOf(SAMER.name), `إجراءات ${SECOND_NAME}`, 'لم يحضر');
    await click(buttonNamed(dialog(), 'لم يحضر'));
    await flush(120);
    expect(toasts()).toContain(`كتب الطبيب في زيارة ${SECOND_NAME}`);
    // The call ends the visit of whoever is in the room, and may be for one who has left.
    expect(toasts()).toContain(`ولو بعد المغادرة. حين تفرغ الغرفة: «نادِ ${SECOND_NAME} الآن»`);
    expect(reads()).toBeGreaterThan(before);
  });
});

describe('order', () => {
  it('puts a patient first as an emergency with a reason', async () => {
    const bench = boardApi();
    const URGENT = `/queue/entries/${E_SECOND}/emergency`;
    bench.api.answers[`/api${URGENT}`] = () => json(200, { entry: FIRST, card: samerCard() });
    await openBoard(bench);
    await choose(cardOf(SAMER.name), `إجراءات ${SECOND_NAME}`, 'طارئ: إلى أول الدور');
    const ask = dialog();
    expect(ask.textContent).toContain(`${SECOND_NAME} إلى أول الدور`);
    await click(radioWith(ask, 'نزيف'));
    await click(buttonNamed(ask, 'إلى أول الدور'));
    await flush(80);
    expect(bodiesOf(bench.api, URGENT)[0]).toMatchObject({ reason: 'bleeding' });
  });

  it('moves a patient up, decided on the card’s version', async () => {
    const bench = boardApi();
    const MOVE = `/queue/entries/${E_SECOND}/move`;
    bench.api.answers[`/api${MOVE}`] = () => json(200, { entry: FIRST, card: samerCard() });
    await openBoard(bench);
    await choose(cardOf(SAMER.name), `إجراءات ${SECOND_NAME}`, 'تقديم أو تأخير');
    await click(buttonNamed(dialog(), 'تقديم مكانًا'));
    await flush(80);
    expect(bodiesOf(bench.api, MOVE)[0]).toMatchObject({ to: 'up', expectVersion: 7 });
  });

  it('skips a patient after the next one', async () => {
    const bench = boardApi();
    const MOVE = `/queue/entries/${E_FIRST}/move`;
    bench.api.answers[`/api${MOVE}`] = () => json(200, { entry: FIRST, card: samerCard() });
    await openBoard(bench);
    await choose(cardOf(SAMER.name), `إجراءات ${FIRST_NAME}`, 'تخطٍّ');
    expect(bodiesOf(bench.api, MOVE)[0]).toMatchObject({ to: 'skip', expectVersion: 7 });
  });

  it('draws the fresh card at once when the order changed meanwhile (stale)', async () => {
    const bench = boardApi();
    bench.api.answers[`/api/queue/entries/${E_FIRST}/move`] = () =>
      errorAnswer(409, 'stale', { card: called });
    await openBoard(bench);
    await choose(cardOf(SAMER.name), `إجراءات ${FIRST_NAME}`, 'تخطٍّ');
    expect(cardOf(SAMER.name).textContent).toContain('التالي: 14');
    expect(toasts()).toContain('تغيّر الدور قبل لحظة');
  });

  it('calls a specific waiting patient now', async () => {
    const bench = boardApi();
    const CALL = `/queue/entries/${E_SECOND}/call`;
    bench.api.answers[`/api${CALL}`] = () =>
      json(200, { card: samerCard(), call: call(14), done: IN_ROOM });
    await openBoard(bench);
    await choose(cardOf(SAMER.name), `إجراءات ${SECOND_NAME}`, 'نادِ 14 الآن');
    expect(bodiesOf(bench.api, CALL)[0]).toMatchObject({ expectVersion: 7 });
    expect(toasts()).toContain('نُودي الرقم 14 إلى العيادة 3');
  });
});
