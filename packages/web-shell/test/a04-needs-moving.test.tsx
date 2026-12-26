// Slice A-04-07 part 3: «مواعيد تحتاج نقلاً» as the owner approved `A04NeedsMoving` on 2026-11-30 —
// nearest first, each cause in words with when it was added (and its detail: a room's name), the
// filters by cause and doctor with counts (improvement 17), «نقل إلى …» after a question
// (improvement 19; none past the first 50), «إبلاغ عبر واتساب» per row and after a move
// (improvement 18), the doctor's own list, none, error, loading; the menu item with its count,
// hidden at 0, absent without `appointments.manage`.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import { buttonIn, chooseOption, textOf } from './a04-book-support.tsx';
import { closePage, movingApi, openPage } from './a04-detail-support.tsx';
import {
  ALLOW_NONE,
  a04Session,
  BRANCH,
  detail,
  PATIENT,
  ROOM_1,
  ROOM_2,
  SLOT_DOCTOR,
} from './a04-support.ts';
import { movingItem, needsMoving } from './a04-views.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const PAGE = '/appointments/needs-moving';
const LIST = '/api/scheduling/needs-moving';

afterEach(async () => {
  await closePage();
  vi.restoreAllMocks();
});

const listReads = (api: ReturnType<typeof movingApi>) =>
  api.requested.filter((u) => u.startsWith(`${LIST}?`));

describe('the list (reception)', () => {
  it('lists the nearest first with each cause, its detail and the nearest move', async () => {
    const api = movingApi();
    const root = await openPage(api, PAGE);
    const text = textOf(root);
    expect(text).toContain('مواعيد تحتاج نقلاً');
    expect(text).toContain(PATIENT.displayName);
    expect(text).toContain('إجازة الطبيب · أُضيف 30/11');
    expect(text).toContain(`أُرشفت الغرفة: ${ROOM_1.name} · أُضيف 30/11`);
    expect(text).toContain('لا وقت قريب: نقل');
    // Nobody waits: nothing is said of it.
    expect(text).not.toContain('سُجّل حضوره');
    expect(text).toMatch(/نقل إلى الخميس 03\/12 · 10:00/);
    expect(listReads(api)[0]).toBe(`${LIST}?branchId=${BRANCH}`);
  });

  it('filters by cause and by doctor with their counts', async () => {
    const api = movingApi();
    const root = await openPage(api, PAGE);
    await chooseOption(root, 'السبب', 'إجازة الطبيب (2)');
    expect(listReads(api).at(-1)).toContain('cause=doctor_leave');
    await chooseOption(root, 'الطبيب', `${SLOT_DOCTOR.name} (3)`);
    expect(listReads(api).at(-1)).toContain(`doctorId=${SLOT_DOCTOR.memberId}`);
  });

  it('moves to the nearest time after a question, then offers WhatsApp', async () => {
    const api = movingApi();
    const item = movingItem(1);
    const MOVE = `/api/appointments/${item.id}/reschedule`;
    api.answers[MOVE] = () =>
      json(200, {
        ...item,
        history: [],
        allowed: { confirm: true, reschedule: true, cancel: true },
      });
    const root = await openPage(api, PAGE);
    await click(
      buttonIn(
        root,
        must(
          [...root.querySelectorAll('button')].find((b) => b.textContent.startsWith('نقل إلى')),
          'nearest',
        ).textContent.trim(),
      ),
    );
    const ask = must(document.querySelector<HTMLElement>('[role="alertdialog"]'), 'question');
    expect(ask.textContent).toContain(`نقل موعد ${PATIENT.displayName} إلى`);
    await click(buttonIn(ask, 'نقل'));
    await flush(80);
    expect(api.bodies[MOVE]?.[0]).toMatchObject({
      doctorId: item.doctor.memberId,
      typeId: item.type.id,
      start: item.nearest?.start,
      queue: null,
      roomId: ROOM_2.id,
      overbook: false,
      expectedUpdatedAt: item.updatedAt,
    });
    expect(textOf(document.body)).toContain(`نُقل موعد ${PATIENT.displayName}`);
    buttonIn(document.body, 'إبلاغ عبر واتساب');
    expect(listReads(api).length).toBeGreaterThanOrEqual(2);
  });

  it('a row’s WhatsApp opens the message apart; its cancel opens the detail', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const api = movingApi();
    const item = movingItem(1);
    api.answers[`/api/appointments/${item.id}`] = () =>
      json(200, {
        ...item,
        note: null,
        cancelReason: null,
        cancelledByName: null,
        cancelledAt: null,
        history: [],
        allowed: { confirm: true, reschedule: true, cancel: true },
        clinicPhone: null,
        patient: { ...item.patient, sex: 'female', birthDate: '1990-01-01' },
      });
    const root = await openPage(api, PAGE);
    await click(buttonIn(root, `إبلاغ ${PATIENT.displayName} عبر واتساب`));
    expect(open.mock.calls[0]?.[2]).toBe('noopener,noreferrer');
    await click(buttonIn(root, `إلغاء موعد ${PATIENT.displayName}`));
    await flush(120);
    expect(api.calls).toContain(`GET /api/appointments/${item.id}`);
  });

  // The lifecycle refuses a move or a cancel of somebody who checked in (409 conflict).
  it('a patient waiting now says so and leads to the detail, with no move or cancel', async () => {
    const api = movingApi();
    const item = movingItem(1, { status: 'waiting' });
    api.answers[LIST] = () => json(200, needsMoving({ items: [item] }));
    api.answers[`/api/appointments/${item.id}`] = () =>
      json(200, detail(item, { allowed: { ...ALLOW_NONE, noShow: true } }));
    const root = await openPage(api, PAGE);
    expect(textOf(root)).toContain('في الانتظار');
    expect(textOf(root)).toContain('سُجّل حضوره، فلا يُنقل موعده ولا يُلغى');
    expect(textOf(root)).toContain('إجازة الطبيب · أُضيف 30/11');
    const labels = [...root.querySelectorAll('main button')].map(
      (b) => b.getAttribute('aria-label') ?? b.textContent.trim(),
    );
    expect(labels.filter((l) => /^(نقل|إلغاء|لا وقت قريب)/.test(l))).toEqual([]);
    await click(buttonIn(root, 'تفاصيل الموعد'));
    await flush(120);
    expect(api.calls).toContain(`GET /api/appointments/${item.id}`);
  });
});

describe('an appointment whose time went by under a leave (audit SCH-06)', () => {
  it('says so and offers only its cancellation, with no message of a day gone', async () => {
    const api = movingApi();
    api.answers[LIST] = () =>
      json(200, needsMoving({ items: [movingItem(1, { past: true, nearest: null })] }));
    const root = await openPage(api, PAGE);
    expect(textOf(root)).toContain('مضى وقته');
    expect(textOf(root)).toContain('إجازة الطبيب · أُضيف 30/11');
    const labels = [...root.querySelectorAll('main button')].map(
      (b) => b.getAttribute('aria-label') ?? b.textContent.trim(),
    );
    expect(labels.filter((l) => l.startsWith('نقل'))).toEqual([]);
    expect(labels.some((l) => l.includes('واتساب') || l.includes('لا وقت قريب'))).toBe(false);
    buttonIn(root, 'إلغاء الموعد');
  });

  it('gives the steps in order, the call first, and speaks of no absence when opened', async () => {
    const api = movingApi();
    api.session = a04Session('reception', ['queue.view', 'queue.manage']);
    const item = movingItem(1, { past: true, nearest: null });
    api.answers[LIST] = () => json(200, needsMoving({ items: [item] }));
    api.answers[`/api/appointments/${item.id}`] = () =>
      // On the day itself the API still lets a member record an absence by hand.
      json(
        200,
        detail(item, {
          allowed: { ...ALLOW_NONE, cancel: true, noShow: true },
          dayRefusal: 'outside_arrival_window',
        }),
      );
    const root = await openPage(api, PAGE);
    expect(textOf(root)).toContain('الاتصال بالمريض، ثم «إلغاء الموعد»، ثم «موعد جديد للمريض»');
    // At this width the other rows have no call.
    buttonIn(root, `اتصال بـ${PATIENT.displayName}`);
    await click(buttonIn(root, 'إلغاء الموعد'));
    await flush(120);
    const opened = textOf(document.body);
    expect(opened).toContain('بعد «إلغاء الموعد» يظهر «موعد جديد للمريض»');
    expect(opened).not.toContain('من قائمة الدور اليومية');
    expect(opened).not.toContain('لم يحضر');
    expect(opened).not.toContain('لا يُسجَّل الحضور الآن');
  });
});

describe('other states', () => {
  it('a doctor sees their own, without filters', async () => {
    const root = await openPage(movingApi('doctor'), PAGE);
    expect(textOf(root)).toContain('مواعيدك التي لم تعد تناسب أوقاتك');
    expect(textOf(root)).not.toContain('كل الأسباب');
  });

  it('none, error with a retry, loading', async () => {
    const api = movingApi('reception', 0);
    api.answers[LIST] = () =>
      json(200, needsMoving({ items: [], counts: { total: 0, byCause: [], byDoctor: [] } }));
    expect(textOf(await openPage(api, PAGE))).toContain('لا مواعيد تحتاج نقلاً');
    await closePage();
    const broken = movingApi();
    broken.answers[LIST] = () => errorAnswer(500, 'internal_error');
    const root = await openPage(broken, PAGE);
    expect(textOf(root)).toContain('تعذّر تحميل القائمة');
    await click(buttonIn(root, 'إعادة المحاولة'));
    expect(listReads(broken).length).toBe(2);
    await closePage();
    const slow = movingApi();
    slow.answers[LIST] = () => new Promise<Response>(() => undefined);
    const waiting = await openPage(slow, PAGE);
    expect(waiting.querySelector('[aria-busy="true"]')).not.toBeNull();
  });
});

describe('the menu item', () => {
  it('carries the count, hides it at 0, and is absent without appointments.manage', async () => {
    const root = await openPage(movingApi('reception', 3), PAGE);
    const link = must(
      [...root.querySelectorAll('nav a')].find((a) => a.textContent.includes('تحتاج نقلاً')),
      'menu item',
    );
    // CountBadge reads its label as hidden text in place of the number.
    expect(link.textContent).toContain('3 مواعيد تحتاج نقلاً');
    await closePage();
    const zero = await openPage(movingApi('reception', 0), '/patients');
    const item = [...zero.querySelectorAll('nav a')].find((a) =>
      a.textContent.includes('تحتاج نقلاً'),
    );
    expect(item?.textContent).not.toMatch(/\d/);
    await closePage();
    const reader = await openPage(movingApi('accountant'), '/patients');
    expect(
      [...reader.querySelectorAll('nav a')].some((a) => a.textContent.includes('تحتاج نقلاً')),
    ).toBe(false);
  });
});
