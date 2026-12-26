// «الإجازات والاستثناءات» and «إجازاتي» (slice A-04-08 part 1; drawing `A04Exceptions`; contract
// rows "List", "Impact before saving", "Add", "Edit, remove"; criteria 6, 26, 27, 30): the list's
// states, the forms with their preview, and each refusal on the form.
import { afterEach, describe, expect, it } from 'vitest';
import {
  BASEL,
  BRANCH,
  callsTo,
  day,
  exception,
  goOffline,
  must,
  open,
  PATIENT,
  RECEPTION,
  settingsApi,
  textOf,
} from './a04s-support.ts';
import { click, field, flush, type Rendered, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
});

const PAGE = '/settings/scheduling/exceptions';
const button = (root: ParentNode, words: string) =>
  must(
    [...root.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent.trim() === words || b.getAttribute('aria-label') === words,
    ),
    `button ${words}`,
  );
const form = () =>
  must(document.querySelector<HTMLElement>('[data-testid="exception-form"]'), 'form');
async function pickReason(option: string) {
  await click(field(form(), 'السبب'));
  await flush(30);
  const found = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (o) => o.textContent.trim() === option,
  );
  await click(must(found, option));
  await flush(40);
}
const notice = (kind: string) => document.querySelector(`[data-notice="${kind}"]`);
const list = (items: unknown[], total = items.length) =>
  json(200, { timeZone: 'Asia/Damascus', items, total });

describe('the list (A04Exceptions: list, past, none, own, removed)', () => {
  it('upcoming items by date: kind, the bookings waiting, the doctor, who added it', async () => {
    const api = settingsApi('receptionist');
    shown = await open(api, PAGE);
    const page = textOf(shown.container);
    expect(page).toContain('الإجازات والاستثناءات');
    expect(page).toContain('إجازة');
    expect(page).toContain('موعدان تحتاج نقلاً');
    expect(page).toContain(BASEL.name);
    expect(page).toContain(RECEPTION);
    expect(page).toContain('إغلاق الفرع');
    expect(page).toContain('كل أطباء الفرع');
    expect(button(shown.container, 'غياب طارئ اليوم')).toBeTruthy();
  });

  it('«السابقة»: asks for `when=past`; past items are read only', async () => {
    const api = settingsApi('owner');
    api.answers['/api/scheduling/exceptions'] = () =>
      list([exception(5, { from: day(-10), to: day(-8) })]);
    shown = await open(api, PAGE);
    expect(callsTo(api, 'GET', '/scheduling/exceptions')).toBe(1);
    await click(
      must(
        [...shown.container.querySelectorAll<HTMLElement>('[role="radio"]')].find(
          (b) => b.textContent.trim() === 'السابقة',
        ),
        'السابقة',
      ),
    );
    await flush(40);
    // Another page of the list: read again with `when=past`.
    expect(callsTo(api, 'GET', '/scheduling/exceptions')).toBe(2);
    expect(shown.container.querySelector('[aria-label^="تعديل"]')).toBeNull();
    expect(textOf(shown.container)).toContain('انتهت');
  });

  it('none: the empty state', async () => {
    const api = settingsApi('owner');
    api.answers['/api/scheduling/exceptions'] = () => list([]);
    shown = await open(api, PAGE);
    expect(textOf(shown.container)).toContain('لا إجازات ولا استثناءات قادمة');
  });

  it('an extra shift inside a leave is marked «لا تُفتح»', async () => {
    const api = settingsApi('owner');
    api.answers['/api/scheduling/exceptions'] = () =>
      list([
        exception(3, {
          kind: 'extra',
          branchId: BRANCH,
          startTime: '17:00',
          endTime: '20:00',
          mode: 'slot',
          stepMinutes: 15,
          reasonKey: null,
          inactive: true,
        }),
      ]);
    shown = await open(api, PAGE);
    expect(textOf(shown.container)).toContain('لا تُفتح');
    expect(textOf(shown.container)).toContain('17:00–20:00');
  });

  it('«إجازاتي»: own leave and the branch’s closures read only, no «إغلاق الفرع» button', async () => {
    const api = settingsApi('doctor');
    shown = await open(api, '/account/leave');
    const page = textOf(shown.container);
    expect(page).toContain('إجازاتي');
    expect(shown.container.querySelectorAll('[aria-label^="حذف"]')).toHaveLength(1);
    expect(
      [...shown.container.querySelectorAll('button')].some(
        (b) => b.textContent.trim() === 'إغلاق الفرع',
      ),
    ).toBe(false);
  });

  it('a support session reads: no add, no tools', async () => {
    shown = await open(settingsApi('support'), PAGE);
    expect(shown.container.querySelector('[aria-label^="تعديل"]')).toBeNull();
    expect(
      [...shown.container.querySelectorAll('button')].some((b) => b.textContent.trim() === 'إجازة'),
    ).toBe(false);
  });
});

describe('adding (A04Exceptions: addLeave, partLeave, addExtra, extraInLeave, addClosure, emergency, saved)', () => {
  it('a leave: the preview lists the bookings, the save says they wait in «تحتاج نقلاً»', async () => {
    const api = settingsApi('receptionist');
    api.answers['/api/scheduling/exceptions/preview'] = () =>
      json(200, {
        affectedCount: 2,
        items: [
          {
            appointmentId: '8b2f4c1e-4a43-4f0e-9f61-3c3b1f6f0a70',
            start: `${day(1)}T08:00:00.000Z`,
            number: null,
            patient: { displayName: PATIENT },
            type: { name: 'مراجعة' },
          },
        ],
        inactive: false,
      });
    shown = await open(api, PAGE);
    await click(button(shown.container, 'إجازة'));
    await flush(80);
    expect(textOf(form())).toContain('موعدان محجوزان في هذه الأوقات');
    expect(textOf(form())).toContain(PATIENT);
    await click(button(form(), 'حفظ الإجازة'));
    await flush(60);
    const body = must(api.bodies['/api/scheduling/exceptions']?.[0]) as Record<string, unknown>;
    expect(body).toMatchObject({ kind: 'leave', branchId: BRANCH, reasonKey: 'travel' });
    expect(textOf(must(notice('saved')))).toContain('«مواعيد تحتاج نقلاً»');
  });

  it('a closure offers the next official holidays, Islamic dates marked estimated', async () => {
    shown = await open(settingsApi('owner'), PAGE);
    await click(button(shown.container, 'إغلاق الفرع'));
    await flush(40);
    expect(textOf(form())).toContain('عطل رسمية قادمة');
    expect(textOf(form())).toContain('كل الأطباء');
  });

  it('a closure’s «أخرى» in words asks for the affected bookings once, not at every letter', async () => {
    const api = settingsApi('owner');
    const PREVIEW = '/api/scheduling/exceptions/preview';
    api.answers[PREVIEW] = () => json(200, { affectedCount: 0, items: [], inactive: false });
    shown = await open(api, PAGE);
    await click(button(shown.container, 'إغلاق الفرع'));
    await flush(40);
    await pickReason('أخرى');
    const before = api.bodies[PREVIEW]?.length ?? 0;
    for (const words of ['ص', 'صي', 'صيانة', 'صيانة المولّدة']) {
      await type(field(form(), 'السبب بكلماتك'), words);
      await flush(20);
    }
    expect(api.bodies[PREVIEW]).toHaveLength(before + 1);
  });

  it('an extra shift in a leave: the preview’s `inactive` warns «تُحفظ ولا يُحجز فيها»', async () => {
    const api = settingsApi('owner');
    api.answers['/api/scheduling/exceptions/preview'] = () =>
      json(200, { affectedCount: 0, items: [], inactive: true });
    shown = await open(api, PAGE);
    await click(button(shown.container, 'فترة إضافية'));
    await flush(80);
    expect(textOf(form())).toContain('هذا اليوم فيه إجازة أو إغلاق');
  });

  it('«غياب طارئ اليوم»: a leave from now to the day’s end, today', async () => {
    const api = settingsApi('receptionist');
    shown = await open(api, PAGE);
    await click(button(shown.container, 'غياب طارئ اليوم'));
    await flush(40);
    expect(textOf(form())).toContain('الطبيب لن يحضر اليوم؟');
    await click(button(form(), 'حفظ الغياب'));
    await flush(60);
    const body = must(api.bodies['/api/scheduling/exceptions']?.[0]) as Record<string, unknown>;
    expect(body).toMatchObject({ kind: 'leave', endTime: '24:00', reasonKey: 'sick' });
    expect(body['from']).toBe(body['to']);
  });

  it('exception_overlap: «توجد إجازة» on the form, nothing closes', async () => {
    const api = settingsApi('receptionist');
    api.answers['/api/scheduling/exceptions'] = (body) =>
      body === undefined ? list([]) : errorAnswer(409, 'exception_overlap');
    shown = await open(api, PAGE);
    await click(button(shown.container, 'إجازة'));
    await flush(40);
    await click(button(form(), 'حفظ الإجازة'));
    await flush(40);
    expect(textOf(must(notice('exception-overlap')))).toContain('توجد إجازة');
    expect(document.querySelector('[data-testid="exception-form"]')).not.toBeNull();
  });

  it('forbidden: a closure refused names who may add it', async () => {
    const api = settingsApi('owner');
    api.answers['/api/scheduling/exceptions'] = (body) =>
      body === undefined ? list([]) : errorAnswer(403, 'forbidden');
    shown = await open(api, PAGE);
    await click(button(shown.container, 'إغلاق الفرع'));
    await flush(40);
    await click(button(form(), 'حفظ الإغلاق'));
    await flush(40);
    expect(notice('forbidden')).not.toBeNull();
  });

  it('offline: nothing is sent', async () => {
    const api = settingsApi('receptionist');
    shown = await open(api, PAGE);
    await click(button(shown.container, 'إجازة'));
    await flush(40);
    const back = await goOffline();
    try {
      await click(button(form(), 'حفظ الإجازة'));
      await flush(40);
      expect(notice('offline')).not.toBeNull();
      expect(callsTo(api, 'POST', '/scheduling/exceptions')).toBe(0);
    } finally {
      await back();
    }
  });
});

describe('editing and removing (A04Exceptions: removeAsk, removed)', () => {
  it('remove asks first, sends the stamp, and says what left «تحتاج نقلاً»', async () => {
    const api = settingsApi('receptionist');
    const item = exception(1, { affectedCount: 2 });
    api.answers[`/api/scheduling/exceptions/${item.id}`] = () =>
      json(200, { ...item, removedAt: item.updatedAt, returnedFromNeedsMoving: 2 });
    shown = await open(api, PAGE);
    await click(must(shown.container.querySelector<HTMLElement>('[aria-label^="حذف"]')));
    await flush(20);
    expect(textOf(document.body)).toContain('تعود الأيام إلى أسبوعها المعتاد');
    await click(button(document.body, 'حذف'));
    await flush(60);
    expect(callsTo(api, 'DELETE', `/scheduling/exceptions/${item.id}`)).toBe(1);
    expect(textOf(must(notice('removed')))).toContain('موعدان صارا ضمن الأوقات');
  });

  it('exception_past and stale on an edit are said on the form', async () => {
    const api = settingsApi('receptionist');
    const item = exception(1);
    api.answers[`/api/scheduling/exceptions/${item.id}`] = () =>
      errorAnswer(409, 'stale', {
        stale: { updatedAt: '2026-12-01T08:15:00.000Z', updatedByName: RECEPTION },
      });
    shown = await open(api, PAGE);
    await click(must(shown.container.querySelector<HTMLElement>('[aria-label^="تعديل"]')));
    await flush(40);
    await click(button(form(), 'حفظ الإجازة'));
    await flush(40);
    expect(textOf(must(notice('stale')))).toContain(RECEPTION);
    api.answers[`/api/scheduling/exceptions/${item.id}`] = () => errorAnswer(409, 'exception_past');
    await click(button(form(), 'حفظ الإجازة'));
    await flush(40);
    expect(textOf(must(notice('past')))).toContain('انتهى');
  });

  // Audit SCH-06: its past days say who was absent on them.
  it('a leave under way keeps its first day and says so', async () => {
    const api = settingsApi('receptionist');
    api.answers['/api/scheduling/exceptions'] = () =>
      list([exception(1, { from: day(-2), to: day(3) })]);
    shown = await open(api, PAGE);
    await click(must(shown.container.querySelector<HTMLElement>('[aria-label^="تعديل"]')));
    await flush(40);
    expect(textOf(form())).toContain('بدأت الإجازة، فلا يتغيّر أول يوم. يمكن تغيير آخر يوم.');
    // «إجازة ساعات» would make it one day, its first: closed too.
    const spans = [...form().querySelectorAll<HTMLElement>('[role="radio"]')];
    expect(spans.map((r) => r.matches('[aria-disabled="true"], :disabled'))).toEqual([true, true]);
    // Those it already touches are not counted again.
    expect(textOf(form())).toContain('لا مواعيد جديدة تتأثر بهذا التعديل');
    const segments = [...form().querySelectorAll<HTMLElement>('[role="spinbutton"]')];
    const off = segments.map((s) => s.matches('[aria-disabled="true"], :disabled'));
    expect(off).toEqual([true, true, true, false, false, false]);
  });

  it('a closure under way says so of the closure', async () => {
    const api = settingsApi('receptionist');
    const closure = { kind: 'closure' as const, memberId: null, reasonKey: 'maintenance' as const };
    api.answers['/api/scheduling/exceptions'] = () =>
      list([exception(1, { ...closure, from: day(-2), to: day(3) })]);
    shown = await open(api, PAGE);
    await click(must(shown.container.querySelector<HTMLElement>('[aria-label^="تعديل"]')));
    await flush(40);
    expect(textOf(form())).toContain('بدأ الإغلاق، فلا يتغيّر أول يوم. يمكن تغيير آخر يوم.');
  });
});
