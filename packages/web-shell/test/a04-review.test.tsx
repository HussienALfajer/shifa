// A-04-07 review fixes (reviewer B1–B4 and two non-blocking): a queue booking's «نقل إلى …» takes
// the next number of the nearest occurrence; a band pressed in the week view books that day; a
// support session works in the clinic's first branch and is offered no write; «موعد جديد للمريض»
// only for a member who books; no WhatsApp or call without a phone.
import { afterEach, describe, expect, it } from 'vitest';
import { withOwnNumber } from '../src/appointments/book/model.ts';
import { must } from './a03-support.ts';
import { buttonIn, radioNamed, textOf } from './a04-book-support.tsx';
import { asked, calendarApi, DAY } from './a04-calendar-support.ts';
import {
  closePage,
  detailApi,
  movingApi,
  openDetail,
  openPage,
  SHOWN,
} from './a04-detail-support.tsx';
import {
  ALLOW_NONE,
  a04Session,
  BRANCH,
  detail,
  PATIENT,
  queueCard,
  queueTime,
  SLOT_DOCTOR,
} from './a04-support.ts';
import { movingItem, needsMoving } from './a04-views.ts';
import { click, flush } from './render.tsx';
import { json } from './support.ts';

afterEach(closePage);

describe('audit SCH-07: another type in the same queue shift', () => {
  it('offers the booking’s own number, though the shift is full, and the next one elsewhere', () => {
    const [day] = queueTime(30, 30).days;
    const card = queueCard(5);
    const own = withOwnNumber(day, card, card.doctor.memberId, 'Asia/Damascus');
    expect(own?.queues).toMatchObject([
      { nextNumber: 13, nextExpectedAt: card.queue?.expectedAt, taken: 29, capacity: 30 },
    ]);
    for (const [moving, doctorId] of [
      [null, card.doctor.memberId],
      [card, SLOT_DOCTOR.memberId],
      [{ ...card, start: '2026-12-04T14:00:00.000Z' }, card.doctor.memberId],
      [{ ...card, queue: null }, card.doctor.memberId],
    ] as const) {
      expect(withOwnNumber(day, moving, doctorId, 'Asia/Damascus')).toEqual(day);
    }
  });
});

const PAGE = '/appointments/needs-moving';
const LIST = '/api/scheduling/needs-moving';

describe('reviewer B1: a queue booking moves to the nearest occurrence’s next number', () => {
  it('sends the occurrence (date and shift start), not a start', async () => {
    const api = movingApi();
    const card = queueCard(5);
    const item = {
      ...movingItem(1),
      ...card,
      patient: { ...card.patient, contactPhone: movingItem(1).patient.contactPhone },
      nearest: { start: '2026-12-04T14:00:00.000Z', roomId: null },
    };
    api.answers[LIST] = () => json(200, needsMoving({ items: [item] }));
    const MOVE = `/api/appointments/${item.id}/reschedule`;
    api.answers[MOVE] = () => json(200, { ...detail(card), allowed: ALLOW_NONE });
    const root = await openPage(api, PAGE);
    const nearest = must(
      [...root.querySelectorAll('button')].find((b) => b.textContent.startsWith('نقل إلى')),
      'nearest',
    );
    await click(nearest);
    await click(
      buttonIn(must(document.querySelector<HTMLElement>('[role="alertdialog"]'), 'ask'), 'نقل'),
    );
    await flush(80);
    expect(api.bodies[MOVE]?.[0]).toMatchObject({
      start: null,
      queue: { date: '2026-12-04', shiftId: '17:00' },
      roomId: null,
    });
  });
});

describe('reviewer B2: a band pressed in the week view books that day', () => {
  it('opens «موعد جديد» on the pressed column’s date', async () => {
    const bench = calendarApi();
    const root = await openPage(bench.api, '/appointments');
    await click(radioNamed(root, 'أسبوع'));
    await flush(120);
    const band = must(
      [...root.querySelectorAll('button')].find((b) =>
        (b.getAttribute('aria-label') ?? '').startsWith('موعد جديد مع الأحد'),
      ),
      'Sunday band',
    );
    await click(band);
    await flush(200);
    expect(
      bench.api.requested.some(
        (u) => u.includes('/scheduling/free-time') && u.includes('from=2026-11-29'),
      ),
    ).toBe(true);
  });
});

describe('reviewer B3: a support session', () => {
  it('reads the clinic’s first branch and is offered no write in the list to move', async () => {
    const bench = calendarApi('support');
    bench.api.session = { ...a04Session('support'), branchId: null };
    bench.api.answers['/api/branches'] = () =>
      json(200, { active: [{ id: BRANCH }], archived: [] });
    const root = await openPage(bench.api, '/appointments');
    expect(asked(bench.api, DAY)[0]).toBe(`branchId=${BRANCH}`);
    expect(textOf(root)).toContain(PATIENT.displayName);
    await closePage();
    const api = movingApi('support');
    const page = await openPage(api, PAGE);
    expect(textOf(page)).toContain(PATIENT.displayName);
    expect(
      [...page.querySelectorAll('button')].some((b) => b.textContent.startsWith('نقل إلى')),
    ).toBe(false);
    expect(
      [...page.querySelectorAll('button')].some((b) =>
        (b.getAttribute('aria-label') ?? '').startsWith('إلغاء موعد'),
      ),
    ).toBe(false);
  });
});

describe('reviewer B4 and the phone', () => {
  it('a reader gets no «موعد جديد للمريض» on a cancelled appointment', async () => {
    const cancelled = detail(SHOWN, {
      status: 'cancelled',
      cancelReason: 'clinic',
      allowed: ALLOW_NONE,
    });
    const root = await openDetail(detailApi('accountant', cancelled));
    expect(textOf(root)).toContain('أُلغي هذا الموعد');
    expect(textOf(root)).not.toContain('موعد جديد للمريض');
  });

  it('no WhatsApp in the list to move without a phone', async () => {
    const api = movingApi();
    const bare = movingItem(1);
    api.answers[LIST] = () =>
      json(
        200,
        needsMoving({ items: [{ ...bare, patient: { ...bare.patient, contactPhone: '' } }] }),
      );
    const root = await openPage(api, PAGE);
    expect(
      [...root.querySelectorAll('button')].some((b) =>
        (b.getAttribute('aria-label') ?? '').includes('عبر واتساب'),
      ),
    ).toBe(false);
    expect(textOf(root)).toContain(SLOT_DOCTOR.name);
  });
});
