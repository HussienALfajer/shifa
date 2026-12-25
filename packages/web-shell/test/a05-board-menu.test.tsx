// Slice A-05-11: the card menu of «الدور اليوم» and today's search (`A05Board`; screen contract
// section «الدور اليوم»): the delay with a reason key or «بدأ» (G1), back to waiting asked once
// (G14), the room for the day (G3), «مراجع بدون موعد» with the doctor chosen (I4), the doctor's
// list for print, and the search of today's patients with «حضر» from a result (I3), its text in
// the body only.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { chooseOption } from './a04-book-support.tsx';
import { BRANCH } from './a04-support.ts';
import {
  boardApi,
  bodiesOf,
  buttonNamed,
  cardOf,
  choose,
  chooseRoom,
  closeBoard,
  dialog,
  elementIn,
  inputIn,
  openBoard,
  routerOf,
  toasts,
} from './a05-board-bench.tsx';
import {
  BOOKED,
  BOOKED_NAME,
  E_BOOKED,
  E_IN_ROOM,
  FIRST,
  IN_ROOM,
  Q_SAMER,
  ROOM_ID_2,
  SAMER,
  samerCard,
  ticket,
  today,
} from './a05-board-support.ts';
import { click, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(async () => {
  await closeBoard();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('the card menu', () => {
  it('records a delay with a reason, then clears it', async () => {
    const bench = boardApi();
    const DELAY = `/api/queue/${Q_SAMER}/delay`;
    bench.api.answers[DELAY] = () => json(200, { card: samerCard(), affectedCount: 6 });
    await openBoard(bench);
    await click(buttonNamed(cardOf(SAMER.name), 'تعديل التأخير'));
    await flush(40);
    const ask = dialog();
    await type(inputIn(ask, 'input'), '20');
    await chooseOption(ask, 'السبب', 'إجراء أطول من المتوقع');
    await click(buttonNamed(ask, 'سجّل التأخير'));
    await flush(80);
    expect(bench.api.calls).toContain(`PUT ${DELAY}`);
    expect(bodiesOf(bench.api, `/queue/${Q_SAMER}/delay`)[0]).toMatchObject({
      minutes: 20,
      reason: 'long_procedure',
    });
    expect(toasts()).toContain('تغيّر الوقت المتوقع لـ 6 مرضى');
    await click(buttonNamed(cardOf(SAMER.name), 'تعديل التأخير'));
    await flush(40);
    await click(buttonNamed(dialog(), 'بدأ الطبيب: إلغاء التأخير'));
    await flush(80);
    expect(bench.api.calls).toContain(`DELETE ${DELAY}`);
  });

  it('records «بدأ الطبيب»', async () => {
    // Of a delay already recorded, «بدأ الطبيب» is its end (A-09-06, `A09Delay`).
    const bench = boardApi('reception', today({ cards: [samerCard({ delay: null })] }));
    bench.api.answers[`/api/queue/${Q_SAMER}/delay`] = () =>
      json(200, { card: samerCard(), affectedCount: 2 });
    await openBoard(bench);
    await choose(cardOf(SAMER.name), `إجراءات دور ${SAMER.name}`, 'تأخير الطبيب');
    await click(buttonNamed(dialog(), 'بدأ الطبيب الآن'));
    await flush(80);
    expect(bodiesOf(bench.api, `/queue/${Q_SAMER}/delay`)[0]).toMatchObject({ started: true });
  });

  it('sends the patient in the room back to waiting after asking', async () => {
    const bench = boardApi();
    const BACK = `/queue/entries/${E_IN_ROOM}/back-to-waiting`;
    bench.api.answers[`/api${BACK}`] = () => json(200, { entry: IN_ROOM, card: samerCard() });
    await openBoard(bench);
    await choose(cardOf(SAMER.name), `إجراءات دور ${SAMER.name}`, 'أعِد المريض الحالي للانتظار');
    expect(dialog().textContent).toContain('أول المنتظرين');
    await click(buttonNamed(dialog(), 'أعِده للانتظار'));
    await flush(80);
    expect(bodiesOf(bench.api, BACK)).toHaveLength(1);
  });

  it('sets the room for the day', async () => {
    const bench = boardApi();
    const ROOM = `/queue/${Q_SAMER}/room`;
    bench.api.answers[`/api${ROOM}`] = () => json(200, { card: samerCard() });
    await openBoard(bench);
    await chooseRoom(SAMER.name, 'غرفة 2');
    expect(bodiesOf(bench.api, ROOM)[0]).toMatchObject({ roomId: ROOM_ID_2 });
  });

  it('opens «مراجع بدون موعد» with the doctor chosen', async () => {
    await openBoard(boardApi());
    await choose(cardOf(SAMER.name), `إجراءات دور ${SAMER.name}`, 'مراجع بدون موعد لهذا الطبيب');
    expect(routerOf().state.location.search).toMatchObject({ walkIn: SAMER.memberId });
  });

  it('prints the doctor’s list', async () => {
    const bench = boardApi();
    const LIST = `/api/queue/${Q_SAMER}/list`;
    const card = samerCard();
    bench.api.answers[LIST] = () =>
      json(200, {
        queueId: Q_SAMER,
        timeZone: 'Asia/Damascus',
        doctor: SAMER,
        occurrence: card.occurrence,
        entries: [IN_ROOM, FIRST, BOOKED],
      });
    const print = vi.fn();
    vi.stubGlobal('print', print);
    const root = await openBoard(bench);
    await choose(cardOf(SAMER.name), `إجراءات دور ${SAMER.name}`, 'طباعة قائمة الطبيب');
    await flush(80);
    expect(bench.api.calls).toContain(`GET ${LIST}`);
    expect(elementIn(root, '[data-testid="queue-print-list"]').textContent).toContain(BOOKED_NAME);
    expect(print).toHaveBeenCalledOnce();
  });
});

describe('search today’s patients', () => {
  it('sends the text in the body and offers «حضر» from a result', async () => {
    const bench = boardApi();
    bench.api.answers['/api/queue/search'] = () =>
      json(200, {
        items: [
          { ...BOOKED, doctor: SAMER, phoneMasked: '0944 ••• 417', actions: { arrive: true } },
        ],
      });
    bench.api.answers[`/api/appointments/${E_BOOKED}/arrive`] = () =>
      json(200, { entry: BOOKED, card: samerCard(), ticket: ticket(15) });
    const root = await openBoard(bench);
    await type(inputIn(root, '[data-testid="queue-search"] input'), '9417');
    await flush(450);
    expect(bodiesOf(bench.api, '/queue/search')[0]).toEqual({ branchId: BRANCH, text: '9417' });
    expect(bench.api.requested.some((u) => u.includes('9417'))).toBe(false);
    const results = elementIn(root, '[data-testid="queue-search-results"]');
    expect(results.textContent).toContain(BOOKED_NAME);
    expect(results.textContent).toContain('0944 ••• 417');
    await click(buttonNamed(results, `حضر: ${BOOKED_NAME}`));
    await flush(80);
    expect(bodiesOf(bench.api, `/appointments/${E_BOOKED}/arrive`)).toHaveLength(1);
  });

  it('hints when the digits are too few', async () => {
    const bench = boardApi();
    bench.api.answers['/api/queue/search'] = () =>
      errorAnswer(400, 'validation_failed', {
        details: [{ path: 'body.text', code: 'custom', reason: 'too_short' }],
      });
    const root = await openBoard(bench);
    await type(inputIn(root, '[data-testid="queue-search"] input'), '94');
    await flush(450);
    expect(root.textContent).toContain('اكتب 4 أرقام على الأقل من الهاتف');
  });
});
