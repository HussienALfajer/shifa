// Slice A-05-11: «الدور اليوم» as the owner approved `A05Board` on 2026-12-01 — the day with a
// card per doctor (QueueCard), the summary line (I2), the screens strip (G12) and its test (I9);
// every state of the board (reception, before, ended, nobody waiting, no shifts, loading, error,
// read-only, support). Actions are in a05-board-actions.test.tsx.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BRANCH } from './a04-support.ts';
import {
  boardApi,
  buttonNamed,
  cardOf,
  closeBoard,
  hasButton,
  openBoard,
  TODAY,
} from './a05-board-bench.tsx';
import {
  BOOKED_NAME,
  DIMA,
  dimaCard,
  FIRST,
  FIRST_NAME,
  GONE_NAME,
  HALL,
  IN_ROOM_NAME,
  SAMER,
  SCREEN_HALL,
  SECOND,
  SECOND_NAME,
  samerCard,
  today,
} from './a05-board-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(async () => {
  await closeBoard();
  vi.restoreAllMocks();
});

describe('the day (reception)', () => {
  it('reads the active branch’s day and draws the heading and the summary line', async () => {
    const bench = boardApi();
    const root = await openBoard(bench);
    expect(root.querySelector('h1')?.textContent).toBe('الدور اليوم');
    expect(bench.api.requested).toContain(`${TODAY}?branchId=${BRANCH}`);
    const summary = root.querySelector('[data-testid="queue-summary"]')?.textContent ?? '';
    expect(summary).toContain('في الانتظار 2');
    expect(summary).toContain('في الغرف 1');
    expect(summary).toContain('انتهى 9');
    expect(summary).toContain('لم يحضر 1');
    expect(summary).toContain('متوسط الانتظار اليوم 18 د');
  });

  it('draws a card per doctor: shift, room, delay, the patient in the room and the order', async () => {
    const root = await openBoard(boardApi());
    expect(root.querySelectorAll('[data-slot="queue-card"]')).toHaveLength(2);
    const card = cardOf(SAMER.name).textContent;
    expect(card).toContain('09:00–13:00 · بالوقت');
    expect(card).toContain('العيادة 3');
    expect(card).toMatch(/متأخر 15 د · تأخّر في البدء · سجّله .+ 10:05/);
    expect(card).toContain(IN_ROOM_NAME);
    expect(card).toContain('في الغرفة منذ 10:31');
    expect(card).toContain('أُعيد النداء ×2');
    expect(card).toContain('التالي: 13');
    expect(card).toContain(FIRST_NAME);
    expect(card).toContain('طارئ: إصابة');
    expect(card).toContain('~10:45');
    expect(card).toContain(SECOND_NAME);
    expect(card).toContain('بدون موعد');
    expect(card).toContain('لم يحضر 3 مرات');
    expect(card).toContain('ترتيب يدوي');
    expect(card).toContain('آخر نداء 10:31 · استقبال-1');
  });

  it('lists those not arrived with «حضر», and the no-shows with their undo', async () => {
    await openBoard(boardApi());
    const card = cardOf(SAMER.name);
    expect(card.textContent).toContain('لم يحضروا بعد · 2');
    expect(hasButton(card, `حضر: ${BOOKED_NAME}`)).toBe(true);
    expect(card.textContent).toContain('لم يحضر · تلقائيًا 09:45');
    expect(hasButton(card, `تراجع عن «لم يحضر»: ${GONE_NAME}`)).toBe(true);
  });

  it('says how many are not shown when more have not arrived', async () => {
    const bench = boardApi('reception', today({ cards: [samerCard({ notArrivedCount: 7 })] }));
    await openBoard(bench);
    expect(cardOf(SAMER.name).textContent).toContain('لم يحضروا بعد · 7 (يظهر 2)');
  });

  it('marks a passed queue number «بعد التالي: فات رقمه» and a long wait', async () => {
    // 09:50: 50 minutes before the server's 10:40 (the board counts from the server's clock).
    const passed = {
      ...SECOND,
      marks: ['passed_number' as const],
      arrivedAt: '2026-12-03T06:50:00.000Z',
    };
    const bench = boardApi(
      'reception',
      today({ cards: [samerCard({ waiting: [FIRST, passed] })] }),
    );
    await openBoard(bench);
    const card = cardOf(SAMER.name).textContent;
    expect(card).toContain('بعد التالي: فات رقمه');
    expect(card).toContain('تنتظر منذ 50 د');
  });

  it('shows a doctor before the shift with «تبدأ 11:00» and nobody waiting', async () => {
    await openBoard(boardApi());
    const card = cardOf(DIMA.name).textContent;
    expect(card).toContain('تبدأ 11:00');
    expect(card).toContain('11:00–15:00 · بالدور');
    expect(card).toContain('لا أحد في الانتظار الآن.');
    expect(card).toContain('الغرفة فارغة.');
  });

  it('turns «التالي» into «إنهاء الحالي» with nobody waiting, and disables it with nobody at all', async () => {
    const bench = boardApi(
      'reception',
      today({ cards: [samerCard({ waiting: [] }), dimaCard({ state: 'live' })] }),
    );
    await openBoard(bench);
    expect(buttonNamed(cardOf(SAMER.name), 'إنهاء الحالي').disabled).toBe(false);
    const empty = cardOf(DIMA.name).querySelector<HTMLButtonElement>('[data-queue-next]');
    expect(empty?.disabled === true || empty?.getAttribute('aria-disabled') === 'true').toBe(true);
  });

  it('ends a card after its shift: «انتهت الفترة», no calls, the undo of a no-show kept', async () => {
    const ended = samerCard({ state: 'ended', inRoom: null, waiting: [], notArrived: [] });
    await openBoard(boardApi('reception', today({ cards: [ended] })));
    const card = cardOf(SAMER.name);
    expect(card.textContent).toContain('انتهت الفترة');
    expect(card.querySelector('[data-queue-next]')).toBeNull();
    expect(hasButton(card, `تراجع عن «لم يحضر»: ${GONE_NAME}`)).toBe(true);
  });

  it('keeps calls on an ended card while someone is still in the room', async () => {
    await openBoard(boardApi('reception', today({ cards: [samerCard({ state: 'ended' })] })));
    expect(cardOf(SAMER.name).querySelector('[data-queue-next]')).not.toBeNull();
  });
});

describe('the states of the day', () => {
  it('says there are no shifts today, with a way to the exceptions', async () => {
    const bench = boardApi('reception', today({ cards: [], hasShiftsToday: false }));
    const root = await openBoard(bench);
    expect(root.textContent).toContain('لا فترات عمل اليوم');
    expect(root.textContent).toContain('الإجازات والاستثناءات');
  });

  it('shows skeleton cards while the day loads', async () => {
    const bench = boardApi();
    bench.day.answer = () => new Promise<Response>(() => undefined);
    const root = await openBoard(bench);
    expect(root.querySelector('[data-testid="queue-loading"]')).not.toBeNull();
  });

  it('says the day could not be read and tries again', async () => {
    const bench = boardApi();
    bench.day.answer = () => errorAnswer(500, 'internal');
    const root = await openBoard(bench);
    expect(root.textContent).toContain('تعذّر تحميل الدور');
    bench.day.answer = () => json(200, today());
    await click(buttonNamed(root, 'إعادة المحاولة'));
    await flush(120);
    expect(root.querySelectorAll('[data-slot="queue-card"]')).toHaveLength(2);
  });
});

describe('read only', () => {
  it.each(['accountant', 'support'] as const)(
    'the %s sees the board without any action',
    async (role) => {
      const root = await openBoard(boardApi(role));
      const card = cardOf(SAMER.name);
      expect(card.querySelector('[data-queue-next]')).toBeNull();
      expect(hasButton(card, `إجراءات دور ${SAMER.name}`)).toBe(false);
      expect(hasButton(card, `حضر: ${BOOKED_NAME}`)).toBe(false);
      expect(hasButton(root, 'اختبار الشاشة: شاشة الصالة')).toBe(false);
      expect(root.querySelector('[data-testid="queue-search"]')).toBeNull();
    },
  );
});

describe('the screens strip', () => {
  it('names each screen with its state and the last time', async () => {
    const root = await openBoard(boardApi());
    const strip = root.querySelector('[data-testid="queue-screens"]')?.textContent ?? '';
    expect(strip).toContain('شاشة الصالة');
    expect(strip).toContain('متصلة');
    expect(strip).toContain('آخر نداء 12 · 10:31');
    expect(strip).toContain('شاشة المدخل');
    expect(strip).toContain('غير متصلة');
    expect(strip).toContain('آخر ظهور 08:55');
    // A branch without voice: nothing of the sound, and no doubt cast on a call nobody spoke.
    expect(strip).not.toContain('لا تأكيد');
  });

  it('names a polling screen «تحديث كل 15 ث»', async () => {
    const bench = boardApi('reception', today({ screens: [{ ...HALL, status: 'polling' }] }));
    const root = await openBoard(bench);
    expect(root.querySelector('[data-testid="queue-screens"]')?.textContent).toContain(
      'تحديث كل 15 ث',
    );
  });

  it('tests a screen («اختبار الشاشة»), and says when it is not connected', async () => {
    const bench = boardApi();
    const TEST = `/api/queue/screens/${SCREEN_HALL}/test`;
    bench.api.answers[TEST] = () => new Response(null, { status: 202 });
    const root = await openBoard(bench);
    await click(buttonNamed(root, 'اختبار الشاشة: شاشة الصالة'));
    await flush(60);
    expect(bench.api.calls).toContain(`POST ${TEST}`);
    expect(root.textContent).toContain('تظهر «اختبار» على شاشة الصالة لثلاث ثوانٍ');
    bench.api.answers[TEST] = () => errorAnswer(409, 'screen_offline');
    await click(buttonNamed(root, 'اختبار الشاشة: شاشة الصالة'));
    await flush(60);
    expect(root.textContent).toContain('لم يصل الاختبار إلى شاشة الصالة');
  });

  it('says when the branch has no screens', async () => {
    const root = await openBoard(boardApi('reception', today({ screens: [] })));
    expect(root.querySelector('[data-testid="queue-screens"]')?.textContent).toContain(
      'لا شاشات انتظار لهذا الفرع',
    );
  });
});

describe('the menu', () => {
  it('shows «الدور اليوم» with `queue.view`, marked as the current page', async () => {
    const root = await openBoard(boardApi());
    const link = [...root.querySelectorAll('nav a')].find((a) =>
      a.textContent.includes('الدور اليوم'),
    );
    expect(link?.getAttribute('href')).toBe('/queue');
    expect(link?.getAttribute('aria-current')).toBe('page');
  });
});
