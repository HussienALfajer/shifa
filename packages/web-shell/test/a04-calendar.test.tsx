// Slice A-04-07 part 4: «المواعيد» as the owner approved `A04Calendar` on 2026-11-30 — the list
// (reception's default, improvement 6), the day by doctor or by room (improvement 7), one doctor's
// week, the month (improvement 9; a press opens that day), date navigation and «اليوم», the doctor
// filter, the needs-moving bar (criterion 36), closure, day off, no hours, error, a doctor's own
// calendar «مواعيدي», read-only roles; a block opens the detail and a working band opens «موعد
// جديد» at the pressed time rounded to the doctor's step (improvement 2).
import { afterEach, describe, expect, it } from 'vitest';
import { must } from './a03-support.ts';
import { buttonIn, chooseOption, radioNamed, textOf } from './a04-book-support.tsx';
import { asked, calendarApi, DAY, MONTH, WEEK } from './a04-calendar-support.ts';
import { closePage, openPage } from './a04-detail-support.tsx';
import {
  AID,
  BRANCH,
  DATE,
  OTHER_PATIENT,
  PATIENT,
  QUEUE_DOCTOR,
  SLOT_DOCTOR,
} from './a04-support.ts';
import { BOOKED, calendarDay, queueDoctor, slotDoctor } from './a04-views.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const PAGE = '/appointments';

afterEach(closePage);

async function view(root: HTMLElement, name: string) {
  await click(radioNamed(root, name));
  await flush(80);
}

describe('the list (reception’s default)', () => {
  it('lists the day’s bookings and numbers with the needs-moving bar', async () => {
    const bench = calendarApi();
    const root = await openPage(bench.api, PAGE);
    const text = textOf(root);
    expect(text).toContain('المواعيد');
    expect(text).toContain(PATIENT.displayName);
    expect(text).toContain(OTHER_PATIENT.displayName);
    expect(text).toContain('10:15');
    expect(text).toContain('الرقم 13 · ~18:36');
    const bar = must(
      root.querySelector<HTMLAnchorElement>('main a[href="/appointments/needs-moving"]'),
      'bar',
    );
    expect(bar.textContent).toContain('4 مواعيد تحتاج نقلاً');
    expect(asked(bench.api, DAY)[0]).toBe(`branchId=${BRANCH}`);
    buttonIn(root, 'موعد جديد');
  });

  it('counts the confirmed among the bookings and the queues’ numbers', async () => {
    // One of the three timed bookings is confirmed; of the queue's three numbers, two are.
    const queued = queueDoctor();
    const shift = must(queued.queues[0], 'queue');
    const first = must(shift.numbers[0], 'number');
    const number = (n: number, status: typeof first.status) => ({
      ...first,
      number: n,
      appointmentId: AID(70 + n),
      status,
    });
    queued.queues = [
      { ...shift, numbers: [number(1, 'confirmed'), number(2, 'booked'), number(3, 'confirmed')] },
    ];
    const bench = calendarApi('reception', calendarDay({ doctors: [slotDoctor(), queued] }));
    const text = textOf(await openPage(bench.api, PAGE));
    expect(text).toContain('6 مواعيد');
    expect(text).toContain('مؤكدة: 3');
  });

  it('a row opens the detail', async () => {
    const bench = calendarApi();
    const root = await openPage(bench.api, PAGE);
    const row = must(
      [...root.querySelectorAll('a')].find((a) => a.textContent.includes(PATIENT.displayName)),
      'row',
    );
    await click(row);
    await flush(120);
    expect(bench.api.calls).toContain(`GET /api/appointments/${BOOKED.id}`);
  });
});

describe('the day, rooms, week and month', () => {
  it('draws a column per doctor with blocks, the queue and the legend', async () => {
    const root = await openPage(calendarApi().api, PAGE);
    await view(root, 'يوم');
    // The grid is a named <section> (an implicit region, which happy-dom's selectors do not see).
    const grid = must(root.querySelector('main section[aria-label^="مواعيد"]'), 'grid');
    expect(grid.querySelector(`[role="group"][aria-label*="${SLOT_DOCTOR.name}"]`)).not.toBeNull();
    expect(textOf(grid)).toContain('12 من 30');
    expect(textOf(root)).toContain('استشارة جديدة');
    expect(textOf(root)).toContain('إجازة أو إغلاق');
  });

  it('by room asks groupBy=room and explains queue bookings', async () => {
    const bench = calendarApi();
    const root = await openPage(bench.api, PAGE);
    await view(root, 'يوم');
    await view(root, 'الغرف');
    expect(asked(bench.api, DAY).at(-1)).toContain('groupBy=room');
    expect(textOf(root)).toContain('غرفة 1');
    expect(textOf(root)).toContain('مواعيد الدور بالأرقام بلا غرفة');
  });

  it('the week of one doctor from Saturday, and the month with a press opening the day', async () => {
    const bench = calendarApi();
    const root = await openPage(bench.api, PAGE);
    await view(root, 'أسبوع');
    expect(asked(bench.api, WEEK).at(-1)).toBe(
      `branchId=${BRANCH}&doctorId=${SLOT_DOCTOR.memberId}&from=2026-11-28`,
    );
    await view(root, 'شهر');
    expect(asked(bench.api, MONTH).at(-1)).toContain('month=2026-12');
    expect(textOf(root)).toContain('14 موعدًا');
    const cell = must(
      root.querySelector<HTMLElement>(
        '[role="gridcell"][data-date="2026-12-07"], [data-date="2026-12-07"]',
      ),
      'day',
    );
    await click(cell);
    await flush(80);
    expect(asked(bench.api, DAY).at(-1)).toContain('date=2026-12-07');
  });

  it('moves a day, returns with «اليوم», and filters by doctor', async () => {
    const bench = calendarApi();
    const root = await openPage(bench.api, PAGE);
    expect(buttonIn(root, 'اليوم').disabled).toBe(true);
    await click(buttonIn(root, 'اليوم التالي'));
    await flush(80);
    expect(asked(bench.api, DAY).at(-1)).toContain('date=2026-12-04');
    await chooseOption(root, 'الطبيب', QUEUE_DOCTOR.name);
    expect(asked(bench.api, DAY).at(-1)).toContain(`doctorId=${QUEUE_DOCTOR.memberId}`);
  });
});

describe('booking from the grid', () => {
  it('a block opens the detail; a working band opens «موعد جديد» with the doctor and date', async () => {
    const bench = calendarApi();
    const root = await openPage(bench.api, PAGE);
    await view(root, 'يوم');
    const band = must(
      [...root.querySelectorAll('button')].find((b) =>
        (b.getAttribute('aria-label') ?? '').includes(`موعد جديد مع ${SLOT_DOCTOR.name}`),
      ),
      'band',
    );
    await click(band);
    await flush(200);
    const book = must(document.querySelector<HTMLElement>('[data-testid="book-form"]'), 'book');
    expect(book.textContent).toContain('موعد جديد');
    expect(
      bench.api.requested.some(
        (u) =>
          u.includes('/scheduling/free-time') &&
          u.includes(`doctorId=${SLOT_DOCTOR.memberId}`) &&
          u.includes(`from=${DATE}`),
      ),
    ).toBe(true);
  });
});

describe('states', () => {
  it('a closure, a day off and no hours', async () => {
    const closed = calendarApi('reception', calendarDay({ closure: { reason: 'holiday' } }));
    const root = await openPage(closed.api, PAGE);
    expect(textOf(root)).toContain('الفرع مغلق اليوم: عطلة رسمية');
    await closePage();
    const off = calendarApi(
      'reception',
      calendarDay({ doctors: [slotDoctor({ shifts: [], appointments: [] })] }),
    );
    const offRoot = await openPage(off.api, PAGE);
    await view(offRoot, 'يوم');
    expect(textOf(offRoot)).toContain('لا دوام');
    await closePage();
    const none = calendarApi('reception', calendarDay({ hasAnySchedule: false, doctors: [] }));
    expect(textOf(await openPage(none.api, PAGE))).toContain('لم تُضبط أوقات العمل بعد');
  });

  it('an error with a retry', async () => {
    const bench = calendarApi();
    bench.day.answer = () => errorAnswer(500, 'internal_error');
    const root = await openPage(bench.api, PAGE);
    expect(textOf(root)).toContain('تعذّر تحميل المواعيد');
    bench.day.answer = () => json(200, calendarDay());
    await click(buttonIn(root, 'إعادة المحاولة'));
    await flush(80);
    expect(textOf(root)).toContain(PATIENT.displayName);
  });

  it('a doctor sees «مواعيدي», their own day, without the filter', async () => {
    const bench = calendarApi('doctor', calendarDay({ scope: 'own', doctors: [slotDoctor()] }));
    const root = await openPage(bench.api, PAGE);
    expect(textOf(root)).toContain('مواعيدي');
    expect(textOf(root)).not.toContain('كل أطباء الفرع');
    expect(root.querySelector('main section[aria-label^="مواعيد"]')).not.toBeNull();
  });

  it('the accountant reads only: no «موعد جديد», no bar, bands not links', async () => {
    const bench = calendarApi('accountant', calendarDay({ needsMovingCount: null }));
    const root = await openPage(bench.api, PAGE);
    expect(textOf(root)).toContain('للقراءة فقط');
    expect(
      [...root.querySelectorAll('button')].some((b) => b.textContent.trim() === 'موعد جديد'),
    ).toBe(false);
    expect(root.querySelector('main a[href="/appointments/needs-moving"]')).toBeNull();
    await view(root, 'يوم');
    expect(
      [...root.querySelectorAll('button')].some((b) =>
        (b.getAttribute('aria-label') ?? '').startsWith('موعد جديد مع'),
      ),
    ).toBe(false);
  });
});
