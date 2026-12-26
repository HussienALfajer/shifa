// Slice A-05-15: «دوري» (`A05MyQueue`, phone and tablet; screen contract section «دوري»; spec
// A-05 criteria 10, 34, 43): the doctor's own queue from GET /queue/mine (the patient in the room
// with the number large, the next ones with expected times, the delay with who recorded it),
// «التالي» naming the number it calls with its undo Toast, asked once when the patient entered
// under a minute ago (I20), «أعِده للانتظار» asked once, recall, the doctor's own delay (G15), a
// press at the same time as reception (G5), no shift now, the shift ended, connection lost with
// the buttons disabled (G13), the error, and the screen kept awake while open (I21).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OTHER_BRANCH } from './a04-support.ts';
import { goOffline } from './a04s-support.ts';
import {
  at,
  type Card,
  call,
  FIRST,
  FIRST_NAME,
  IN_ROOM,
  IN_ROOM_NAME,
  NOW,
  Q_SAMER,
  SECOND,
  SECOND_NAME,
  samerCard,
} from './a05-board-support.ts';
import {
  a05dApi,
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  JUST_NOW,
  MINE_PAGE,
  mine,
  noDialog,
  one,
  openPage,
  queriesOf,
  toasts,
} from './a05d-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const page = () => one('[data-testid="my-queue"]');
const NEXT = `/api/queue/${Q_SAMER}/next`;

const called = samerCard({
  version: 8,
  inRoom: { ...FIRST, status: 'in_room', inRoomSince: NOW, calledAt: NOW },
  waiting: [SECOND],
});

let lock: { released: number; requested: number };

beforeEach(() => {
  lock = { released: 0, requested: 0 };
  Object.defineProperty(navigator, 'wakeLock', {
    configurable: true,
    value: {
      request: vi.fn(() => {
        lock.requested += 1;
        return Promise.resolve({
          released: false,
          release: () => {
            lock.released += 1;
            return Promise.resolve();
          },
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        });
      }),
    },
  });
});

afterEach(async () => {
  Reflect.deleteProperty(navigator, 'wakeLock');
  await closePage();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('the doctor’s queue (live, delayed)', () => {
  it('shows the patient in the room, the next ones with expected times and the delay', async () => {
    const api = a05dApi('doctor');
    await openPage(api, MINE_PAGE);
    expect(api.requested).toContain('/api/queue/mine');
    const shown = page().textContent;
    expect(document.querySelector('h1')?.textContent).toBe('دوري');
    expect(shown).toContain('09:00–13:00');
    expect(shown).toContain('العيادة 3');
    const now = one('[data-testid="my-queue-now"]');
    expect(one('[data-slot="my-queue-number"]', now).textContent).toBe('12');
    expect(now.textContent).toContain(IN_ROOM_NAME);
    expect(now.textContent).toContain('34 سنة');
    expect(now.textContent).toContain('مراجعة');
    expect(now.textContent).toContain('10:31');
    // «فتح الملف» goes to the chart (A-03), by id only.
    const chart = one('a[data-testid="my-queue-chart"]', now);
    expect(chart.getAttribute('href')).toBe(`/patients/${IN_ROOM.patient.id}`);
    const rows = [...document.querySelectorAll('[data-testid="my-queue-next"] li')];
    expect(rows.map((r) => r.textContent.includes(FIRST_NAME))).toEqual([true, false]);
    expect(rows[1]?.textContent).toContain(SECOND_NAME);
    expect(rows[0]?.textContent).toContain('~10:45');
    expect(rows[1]?.textContent).toContain('بدون موعد');
    // The delay with who recorded it (G15).
    const delay = one('[data-testid="my-queue-delay"]');
    expect(delay.textContent).toContain('متأخر 15 د');
    expect(delay.textContent).toContain('10:05');
    expect(hasButton(document, 'التالي: 13')).toBe(true);
  });

  it('takes another branch from ?branchId= (ids only in the query)', async () => {
    const api = a05dApi('doctor');
    await openPage(api, `${MINE_PAGE}?branchId=${OTHER_BRANCH}`);
    expect(api.requested).toContain(`/api/queue/mine?branchId=${OTHER_BRANCH}`);
  });
});

describe('«التالي»', () => {
  it('calls the number it names, says so and offers «تراجع»', async () => {
    const api = a05dApi('doctor');
    api.answers[NEXT] = () => json(200, { card: called, call: call(13), done: IN_ROOM });
    await openPage(api, MINE_PAGE);
    await click(buttonNamed(document, 'التالي: 13'));
    await flush(80);
    const sent = bodiesOf(api, `/queue/${Q_SAMER}/next`)[0] as {
      commandId?: unknown;
      deviceTime?: unknown;
      expectVersion?: unknown;
    };
    expect(sent.commandId).toMatch(UUID);
    expect(typeof sent.deviceTime).toBe('string');
    expect(sent.expectVersion).toBe(7);
    expect(toasts()).toContain('نُودي الرقم 13 إلى العيادة 3');
    expect(toasts()).toContain('تراجع');
    // The answered card is drawn at once: 13 is in the room, 14 is next.
    expect(one('[data-slot="my-queue-number"]').textContent).toBe('13');
    expect(hasButton(document, 'التالي: 14')).toBe(true);
  });

  it('asks once when the patient entered under a minute ago (I20)', async () => {
    const api = a05dApi('doctor');
    api.answers['/api/queue/mine'] = () =>
      json(200, mine({ card: samerCard({ inRoom: { ...IN_ROOM, inRoomSince: JUST_NOW } }) }));
    api.answers[NEXT] = () => json(200, { card: called, call: call(13), done: IN_ROOM });
    await openPage(api, MINE_PAGE);
    await click(buttonNamed(document, 'التالي: 13'));
    await flush(60);
    expect(dialog().textContent).toContain('إنهاء زيارة الرقم 12');
    await click(buttonNamed(dialog(), 'رجوع'));
    await flush(60);
    expect(noDialog()).toBe(true);
    expect(bodiesOf(api, `/queue/${Q_SAMER}/next`)).toHaveLength(0);
    await click(buttonNamed(document, 'التالي: 13'));
    await flush(60);
    await click(buttonNamed(dialog(), 'التالي: 13'));
    await flush(80);
    expect(bodiesOf(api, `/queue/${Q_SAMER}/next`)).toHaveLength(1);
  });

  // Audit C-2: the answer is about the patients the question named, never about who came since.
  const askedOf = async (since: Card) => {
    const api = a05dApi('doctor');
    const asked = samerCard({ inRoom: { ...IN_ROOM, inRoomSince: JUST_NOW } });
    api.answers['/api/queue/mine'] = () => json(200, mine({ card: asked }));
    api.answers[NEXT] = () => json(200, { card: called, call: call(13), done: IN_ROOM });
    await openPage(api, MINE_PAGE);
    await click(buttonNamed(document, 'التالي: 13'));
    await flush(60);
    api.answers['/api/queue/mine'] = () => json(200, mine({ card: since }));
    await queriesOf().invalidateQueries({ queryKey: ['clinic'] });
    await flush(60);
    await click(buttonNamed(dialog(), 'التالي: 13'));
    await flush(80);
    return bodiesOf(api, `/queue/${Q_SAMER}/next`);
  };

  it('ends nobody else’s visit when reception called while the question was open', async () => {
    expect(await askedOf(called)).toHaveLength(0);
    expect(noDialog()).toBe(true);
    expect(toasts()).toContain('تغيّر الدور قبل لحظة؛ هذا هو الترتيب الآن');
    expect(one('[data-slot="my-queue-number"]').textContent).toBe('13');
  });

  it('calls nobody but the number it named', async () => {
    const inRoom = { ...IN_ROOM, inRoomSince: JUST_NOW };
    expect(await askedOf(samerCard({ version: 8, inRoom, waiting: [SECOND, FIRST] }))).toHaveLength(
      0,
    );
  });

  it('goes on with the version held now when only the rest of the card changed', async () => {
    const inRoom = { ...IN_ROOM, inRoomSince: JUST_NOW };
    const sent = await askedOf(samerCard({ version: 8, inRoom, waiting: [FIRST] }));
    expect(sent).toMatchObject([{ expectVersion: 8 }]);
  });

  it('names reception when both pressed at once (G5)', async () => {
    const api = a05dApi('doctor');
    api.answers[NEXT] = () => errorAnswer(409, 'already_called', { card: called, call: call(13) });
    await openPage(api, MINE_PAGE);
    await click(buttonNamed(document, 'التالي: 13'));
    await flush(80);
    expect(page().textContent).toContain('نُودي الرقم 13 من جهاز آخر (استقبال-1) قبل لحظة');
    expect(one('[data-slot="my-queue-number"]').textContent).toBe('13');
  });

  it('ends the visit with nobody waiting («إنهاء الحالي») and is off with nobody at all', async () => {
    const api = a05dApi('doctor');
    api.answers['/api/queue/mine'] = () =>
      json(
        200,
        mine({ card: samerCard({ waiting: [], counts: { waiting: 0, done: 9, noShow: 1 } }) }),
      );
    await openPage(api, MINE_PAGE);
    expect(hasButton(document, 'إنهاء الحالي')).toBe(true);
    await closePage();
    api.answers['/api/queue/mine'] = () =>
      json(200, mine({ card: samerCard({ inRoom: null, waiting: [] }) }));
    await openPage(api, MINE_PAGE);
    expect(page().textContent).toContain('لا أحد ينتظر الآن');
    expect(buttonNamed(document, 'التالي').disabled).toBe(true);
    expect(buttonNamed(document, 'إعادة نداء').disabled).toBe(true);
  });
});

describe('recall, back to waiting and the delay', () => {
  it('recalls the patient in the room', async () => {
    const api = a05dApi('doctor');
    const RECALL = `/api/queue/${Q_SAMER}/recall`;
    api.answers[RECALL] = () =>
      json(200, { card: samerCard({ version: 8 }), call: call(12, { recall: true }) });
    await openPage(api, MINE_PAGE);
    await click(buttonNamed(document, 'إعادة نداء'));
    await flush(80);
    expect(bodiesOf(api, `/queue/${Q_SAMER}/recall`)).toHaveLength(1);
    expect(toasts()).toContain('أُعيد نداء الرقم 12');
  });

  it('sends the patient back to waiting after asking once', async () => {
    const api = a05dApi('doctor');
    const BACK = `/api/queue/entries/${IN_ROOM.appointmentId}/back-to-waiting`;
    api.answers[BACK] = () =>
      json(200, { entry: { ...IN_ROOM, status: 'waiting' }, card: samerCard({ inRoom: null }) });
    await openPage(api, MINE_PAGE);
    await click(buttonNamed(document, 'أعِده للانتظار'));
    await flush(60);
    expect(dialog().textContent).toContain(IN_ROOM_NAME);
    expect(bodiesOf(api, `/queue/entries/${IN_ROOM.appointmentId}/back-to-waiting`)).toHaveLength(
      0,
    );
    await click(buttonNamed(dialog(), 'أعِده للانتظار'));
    await flush(80);
    expect(bodiesOf(api, `/queue/entries/${IN_ROOM.appointmentId}/back-to-waiting`)).toHaveLength(
      1,
    );
    expect(page().textContent).toContain('لا أحد في الغرفة');
  });

  it('records and clears the doctor’s own delay (G15)', async () => {
    const api = a05dApi('doctor');
    const DELAY = `/api/queue/${Q_SAMER}/delay`;
    const sent: unknown[] = [];
    api.answers[DELAY] = (body) => {
      sent.push(body);
      return json(200, { card: samerCard({ delay: null, version: 8 }), affectedCount: 2 });
    };
    await openPage(api, MINE_PAGE);
    await click(buttonNamed(document, 'متأخر 15 د'));
    await flush(60);
    await click(buttonNamed(dialog(), 'بدأ الطبيب: إلغاء التأخير'));
    await flush(80);
    expect(api.calls).toContain(`DELETE /api/queue/${Q_SAMER}/delay`);
    expect(sent).toHaveLength(1);
    expect(document.querySelector('[data-testid="my-queue-delay"]')).toBeNull();
  });
});

describe('no shift, ended, offline, error', () => {
  it('no shift now: names the next shift today', async () => {
    const api = a05dApi('doctor');
    api.answers['/api/queue/mine'] = () =>
      json(
        200,
        mine({
          card: null,
          nextOccurrence: { start: at('17:00'), end: at('21:00'), mode: 'queue', bookedCount: 14 },
        }),
      );
    await openPage(api, MINE_PAGE);
    expect(page().textContent).toContain('لا فترة لك الآن');
    expect(page().textContent).toContain('17:00–21:00');
    expect(page().textContent).toContain('14');
    expect(hasButton(document, 'التالي')).toBe(false);
  });

  // Walk of 2026-12-26: «اليوم 00:00–00:00» for a shift the other pages write «00:00–24:00».
  it('a shift that ends at midnight ends at 24:00, running or next', async () => {
    const api = a05dApi('doctor');
    const day = samerCard().occurrence;
    api.answers['/api/queue/mine'] = () =>
      json(
        200,
        mine({ card: samerCard({ occurrence: { ...day, start: at('00:00'), end: at('24:00') } }) }),
      );
    await openPage(api, MINE_PAGE);
    expect(page().textContent).toContain('00:00–24:00');
    await closePage();
    api.answers['/api/queue/mine'] = () =>
      json(
        200,
        mine({
          card: null,
          nextOccurrence: { start: at('17:00'), end: at('24:00'), mode: 'queue', bookedCount: 3 },
        }),
      );
    await openPage(api, MINE_PAGE);
    expect(page().textContent).toContain('17:00–24:00');
  });

  it('no shift today at all', async () => {
    const api = a05dApi('doctor');
    api.answers['/api/queue/mine'] = () => json(200, mine({ card: null }));
    await openPage(api, MINE_PAGE);
    expect(page().textContent).toContain('لا فترة لك اليوم');
  });

  it('the shift ended: counts and when the rest turn no-show', async () => {
    const api = a05dApi('doctor');
    api.answers['/api/queue/mine'] = () =>
      json(
        200,
        mine({
          card: samerCard({
            state: 'ended',
            inRoom: null,
            waiting: [],
            counts: { waiting: 0, done: 16, noShow: 1 },
          }),
        }),
      );
    await openPage(api, MINE_PAGE);
    expect(page().textContent).toContain('انتهت فترتك 09:00–13:00');
    expect(page().textContent).toContain('16');
    expect(page().textContent).toContain('14:00');
    expect(hasButton(document, 'التالي')).toBe(false);
  });

  it('connection lost: says reception can still call and disables the buttons (G13)', async () => {
    const api = a05dApi('doctor');
    await openPage(api, MINE_PAGE);
    const back = await goOffline();
    await flush(40);
    const lost = one('[data-testid="my-queue-offline"]');
    expect(lost.textContent).toContain('انقطع الاتصال');
    expect(lost.textContent).toContain('الاستقبال');
    expect(buttonNamed(document, 'التالي: 13').disabled).toBe(true);
    expect(buttonNamed(document, 'إعادة نداء').disabled).toBe(true);
    expect(buttonNamed(document, 'أعِده للانتظار').disabled).toBe(true);
    await back();
    await flush(40);
    expect(document.querySelector('[data-testid="my-queue-offline"]')).toBeNull();
    expect(buttonNamed(document, 'التالي: 13').disabled).toBe(false);
  });

  it('the error, with a retry', async () => {
    const api = a05dApi('doctor');
    api.answers['/api/queue/mine'] = () => errorAnswer(500, 'internal');
    await openPage(api, MINE_PAGE);
    expect(page().textContent).toContain('تعذّر تحميل دورك');
    api.answers['/api/queue/mine'] = () => json(200, mine());
    await click(buttonNamed(document, 'إعادة المحاولة'));
    await flush(100);
    expect(one('[data-slot="my-queue-number"]').textContent).toBe('12');
  });
});

describe('the screen kept awake and the navigation (I21)', () => {
  it('asks for a screen wake lock while open and releases it on leaving', async () => {
    const api = a05dApi('doctor');
    await openPage(api, MINE_PAGE);
    expect(lock.requested).toBe(1);
    await closePage();
    expect(lock.released).toBe(1);
  });

  it('«دوري» is in a doctor’s navigation, not reception’s', async () => {
    await openPage(a05dApi('doctor'), MINE_PAGE);
    const doctorNav = [...document.querySelectorAll('nav a')].map((a) => a.textContent.trim());
    expect(doctorNav).toContain('دوري');
    await closePage();
    await openPage(a05dApi('reception'), '/queue');
    const deskNav = [...document.querySelectorAll('nav a')].map((a) => a.textContent.trim());
    expect(deskNav).not.toContain('دوري');
  });
});
