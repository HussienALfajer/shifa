// «أوقات العمل» and «أوقات عملي» (slice A-04-08 part 1; drawing `A04Hours`; contract rows "Doctor
// list", "A doctor's week", "Bookings affected", "Save", "Cancel the scheduled change"; criteria
// 4, 5, 21–23, 26–29): the list states, the week's states and each refusal on its line or Callout.
import { afterEach, describe, expect, it } from 'vitest';
import {
  BASEL,
  BRANCH,
  BRANCH_NAME,
  callsTo,
  day,
  doctors,
  goOffline,
  MONA,
  must,
  OTHER_BRANCH,
  OTHER_BRANCH_NAME,
  open,
  RECEPTION,
  SAMER,
  schedule,
  settingsApi,
  textOf,
} from './a04s-support.ts';
import type { Rendered } from './render.tsx';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
});

const HOURS = '/settings/scheduling/hours';
const byText = (root: ParentNode, selector: string, words: string) =>
  must(
    [...root.querySelectorAll<HTMLElement>(selector)].find((e) => e.textContent.includes(words)),
    words,
  );
const button = (root: ParentNode, words: string) =>
  must(
    [...root.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent.trim() === words || b.getAttribute('aria-label') === words,
    ),
    `button ${words}`,
  );
const notice = (kind: string) => document.querySelector(`[data-notice="${kind}"]`);
/** Edits the week so the save bar is enabled: Friday gets a shift. */
const edit = async (root: ParentNode) => {
  await click(button(root, 'إضافة فترة يوم الجمعة'));
};

describe('the doctor list (A04Hours: week, notSet, noDoctors, reception)', () => {
  it('lists the branch’s doctors with their state, days and hours; the first one opens', async () => {
    shown = await open(settingsApi('owner'), HOURS);
    const page = textOf(shown.container);
    expect(page).toContain('أوقات العمل');
    expect(page).toContain(SAMER.name);
    expect(page).toContain('مضبوط');
    expect(page).toContain('6 أيام · 32 ساعة');
    expect(page).toContain('لم تُضبط');
    expect(page).toContain('مجدول');
    expect(page).toContain(`${SAMER.name} · ${BRANCH_NAME}`);
    // «الأسبوع في لمحة» with the other branch, read only.
    expect(page).toContain(OTHER_BRANCH_NAME);
    expect(page).toContain('سارٍ منذ');
    // The tabs of «إعدادات المواعيد».
    expect(page).toContain('الإجازات والاستثناءات');
  });

  it('reception sets every doctor’s week too', async () => {
    shown = await open(settingsApi('receptionist'), HOURS);
    expect(textOf(shown.container)).toContain(SAMER.name);
    expect(textOf(shown.container)).toContain('حفظ الأسبوع');
  });

  it('no doctors in the branch: the empty state with «الفريق» for the owner', async () => {
    const api = settingsApi('owner');
    api.answers['/api/scheduling/schedules'] = () => json(200, doctors({ doctors: [] }));
    shown = await open(api, HOURS);
    expect(textOf(shown.container)).toContain(`لا أطباء في ${BRANCH_NAME} بعد`);
    expect(button(shown.container, 'الفريق')).toBeTruthy();
  });

  it('a doctor without hours: «لم تُضبط» and the templates; «صباحي» fills the week', async () => {
    const api = settingsApi('owner');
    api.answers['/api/scheduling/schedules'] = () =>
      json(
        200,
        doctors({
          doctors: [doctors().doctors[3], doctors().doctors[0]].filter((d) => d !== undefined),
        }),
      );
    shown = await open(api, HOURS);
    expect(textOf(shown.container)).toContain(`لم تُضبط أوقات ${MONA.name} في هذا الفرع`);
    await click(byText(shown.container, 'button', 'صباحي'));
    expect(shown.container.querySelectorAll('[data-testid="shift"]')).toHaveLength(6);
    await click(button(shown.container, 'حفظ الأسبوع'));
    await flush(40);
    const body = must(api.bodies[`/api/scheduling/schedules/${MONA.memberId}`]?.[0]) as {
      expectedUpdatedAt: unknown;
      shifts: unknown[];
      branchId: string;
    };
    expect(body.expectedUpdatedAt).toBeNull();
    expect(body.shifts).toHaveLength(6);
    expect(body.branchId).toBe(BRANCH);
  });

  it('a load failure: the error state with «إعادة المحاولة»', async () => {
    const api = settingsApi('owner');
    api.answers['/api/scheduling/schedules'] = () => errorAnswer(500, 'internal_error');
    shown = await open(api, HOURS);
    expect(textOf(shown.container)).toContain('تعذّر تحميل أوقات العمل');
    expect(button(shown.container, 'إعادة المحاولة')).toBeTruthy();
  });
});

describe('the week’s versions (scheduled, temporary)', () => {
  it('a scheduled change: the Callout, the switch, and its cancel with the stamp', async () => {
    const api = settingsApi('owner');
    const pending = { effectiveFrom: day(30), effectiveUntil: null, shifts: [] };
    api.answers[`/api/scheduling/schedules/${SAMER.memberId}`] = () =>
      json(200, schedule({ pending }));
    let cancelled = '';
    api.answers[`/api/scheduling/schedules/${SAMER.memberId}/pending`] = () => {
      cancelled = 'yes';
      return new Response(null, { status: 204 });
    };
    shown = await open(api, HOURS);
    expect(textOf(shown.container)).toContain('تغيير مجدول يسري من');
    expect(textOf(shown.container)).toContain('الحالي');
    await click(button(shown.container, 'إلغاء التغيير المجدول'));
    await flush(40);
    expect(cancelled).toBe('yes');
    expect(callsTo(api, 'DELETE', `/scheduling/schedules/${SAMER.memberId}/pending`)).toBe(1);
  });

  it('a temporary week: «المعتاد / مؤقت» and its end date', async () => {
    const api = settingsApi('owner');
    const temporary = { effectiveFrom: day(60), effectiveUntil: day(90), shifts: [] };
    api.answers[`/api/scheduling/schedules/${SAMER.memberId}`] = () =>
      json(200, schedule({ temporary }));
    shown = await open(api, HOURS);
    expect(textOf(shown.container)).toContain('أسبوع مؤقت من');
    expect(textOf(shown.container)).toContain('المعتاد');
    expect(textOf(shown.container)).toContain('مؤقت حتى');
  });
});

describe('saving a week (criteria 5, 27–29)', () => {
  it('nothing affected: saves without a question and says so', async () => {
    const api = settingsApi('owner');
    shown = await open(api, HOURS);
    await edit(shown.container);
    await click(button(shown.container, 'حفظ الأسبوع'));
    await flush(40);
    expect(callsTo(api, 'POST', `/scheduling/schedules/${SAMER.memberId}/preview`)).toBe(1);
    expect(callsTo(api, 'PUT', `/scheduling/schedules/${SAMER.memberId}`)).toBe(1);
    expect(notice('saved')).not.toBeNull();
  });

  it('bookings affected: asks with the count, saves on «حفظ والنقل لاحقًا», links the list', async () => {
    const api = settingsApi('owner');
    api.answers[`/api/scheduling/schedules/${SAMER.memberId}/preview`] = () =>
      json(200, { affectedCount: 3, firstDates: [day(6), day(13)] });
    api.answers[`/api/scheduling/schedules/${SAMER.memberId}`] = (body) =>
      body === undefined
        ? json(200, schedule())
        : json(200, { ...schedule(), movedToNeedsMoving: 3 });
    shown = await open(api, HOURS);
    await edit(shown.container);
    await click(button(shown.container, 'حفظ الأسبوع'));
    await flush(40);
    expect(textOf(document.body)).toContain('3 مواعيد محجوزة تصير خارج الأوقات الجديدة');
    expect(callsTo(api, 'PUT', `/scheduling/schedules/${SAMER.memberId}`)).toBe(0);
    await click(button(document.body, 'حفظ والنقل لاحقًا'));
    await flush(60);
    expect(callsTo(api, 'PUT', `/scheduling/schedules/${SAMER.memberId}`)).toBe(1);
    expect(textOf(must(notice('saved')))).toContain('3 مواعيد');
    expect(textOf(document.body)).toContain('عرض المواعيد (3)');
  });

  it('shift_overlap: the Callout names the other branch and its times; the shift is marked', async () => {
    const api = settingsApi('owner');
    api.answers[`/api/scheduling/schedules/${SAMER.memberId}/preview`] = () =>
      errorAnswer(409, 'shift_overlap', {
        shiftOverlap: {
          weekday: 6,
          start: '09:00',
          end: '13:00',
          otherBranchId: OTHER_BRANCH,
          otherBranchName: OTHER_BRANCH_NAME,
          otherStart: '10:00',
          otherEnd: '12:00',
        },
      });
    shown = await open(api, HOURS);
    await edit(shown.container);
    await click(button(shown.container, 'حفظ الأسبوع'));
    await flush(40);
    const callout = textOf(must(notice('overlap')));
    expect(callout).toContain(OTHER_BRANCH_NAME);
    expect(callout).toContain('10:00–12:00');
    expect(
      textOf(must(shown.container.querySelector('[data-weekday="6"] [role="alert"]'))),
    ).toContain(OTHER_BRANCH_NAME);
    expect(callsTo(api, 'PUT', `/scheduling/schedules/${SAMER.memberId}`)).toBe(0);
  });

  it.each([
    ['overlap_same_day', 'تتداخل مع فترة أخرى في اليوم نفسه'],
    ['end_before_start', 'النهاية قبل البداية'],
    ['after_midnight', 'الفترة تنتهي عند 24:00 على الأكثر'],
    ['shorter_than_step', 'الفترة أقصر من خطوة المواعيد'],
    ['capacity_range', 'السعة من 1 إلى 300 رقم'],
  ])('the server’s 400 %s lands on the shift’s line', async (reason, words) => {
    const api = settingsApi('owner');
    api.answers[`/api/scheduling/schedules/${SAMER.memberId}/preview`] = () =>
      errorAnswer(400, 'validation_failed', {
        details: [{ path: 'body.shifts.0.end', code: 'custom', reason }],
      });
    shown = await open(api, HOURS);
    await edit(shown.container);
    await click(button(shown.container, 'حفظ الأسبوع'));
    await flush(40);
    expect(
      textOf(must(shown.container.querySelector('[data-weekday="0"] [role="alert"]'))),
    ).toContain(words);
  });

  it('effective_date: the date is refused, nothing saved', async () => {
    const api = settingsApi('owner');
    api.answers[`/api/scheduling/schedules/${SAMER.memberId}/preview`] = () =>
      errorAnswer(400, 'validation_failed', {
        details: [{ path: 'body.effectiveFrom', code: 'custom', reason: 'effective_date' }],
      });
    shown = await open(api, HOURS);
    await edit(shown.container);
    await click(button(shown.container, 'حفظ الأسبوع'));
    await flush(40);
    expect(notice('effective-date')).not.toBeNull();
  });

  it('stale: who saved and when, with a reload; the edits stay', async () => {
    const api = settingsApi('owner');
    api.answers[`/api/scheduling/schedules/${SAMER.memberId}`] = (body) =>
      body === undefined
        ? json(200, schedule())
        : errorAnswer(409, 'stale', {
            stale: { updatedAt: '2026-12-01T08:15:00.000Z', updatedByName: RECEPTION },
          });
    shown = await open(api, HOURS);
    await edit(shown.container);
    await click(button(shown.container, 'حفظ الأسبوع'));
    await flush(40);
    expect(textOf(must(notice('stale')))).toContain(RECEPTION);
    expect(button(shown.container, 'إعادة التحميل')).toBeTruthy();
    expect(
      shown.container.querySelectorAll('[data-weekday="6"][data-testid="shift"]'),
    ).toHaveLength(1);
  });

  it('offline: nothing is sent, nothing saved later', async () => {
    const api = settingsApi('owner');
    shown = await open(api, HOURS);
    await edit(shown.container);
    const back = await goOffline();
    try {
      await click(button(shown.container, 'حفظ الأسبوع'));
      await flush(40);
      expect(notice('offline')).not.toBeNull();
      expect(callsTo(api, 'PUT', `/scheduling/schedules/${SAMER.memberId}`)).toBe(0);
      expect(callsTo(api, 'POST', `/scheduling/schedules/${SAMER.memberId}/preview`)).toBe(0);
    } finally {
      await back();
    }
  });
});

describe('who sees what', () => {
  it('a support session reads the week: no save bar, no tools', async () => {
    shown = await open(settingsApi('support'), HOURS);
    const page = textOf(shown.container);
    expect(page).toContain('للقراءة فقط');
    expect(page).not.toContain('حفظ الأسبوع');
    expect(shown.container.querySelector('[aria-label="إضافة فترة يوم السبت"]')).toBeNull();
  });

  it('«أوقات عملي»: a doctor with own hours only edits their own week', async () => {
    const api = settingsApi('doctor');
    api.answers[`/api/scheduling/schedules/${BASEL.memberId}`] = () =>
      json(200, schedule({ memberId: BASEL.memberId, otherBranches: [] }));
    shown = await open(api, '/account/hours');
    const page = textOf(shown.container);
    expect(page).toContain('أوقات عملي');
    expect(page).toContain('إجازاتي');
    expect(page).toContain(BASEL.name);
    expect(page).not.toContain(SAMER.name);
    expect(callsTo(api, 'GET', '/scheduling/schedules')).toBe(0);
    expect(callsTo(api, 'GET', `/scheduling/schedules/${BASEL.memberId}`)).toBe(1);
  });

  it('a doctor sent to the manager’s page lands on «أوقات عملي»', async () => {
    const api = settingsApi('doctor');
    api.answers[`/api/scheduling/schedules/${BASEL.memberId}`] = () =>
      json(200, schedule({ memberId: BASEL.memberId }));
    shown = await open(api, HOURS);
    await flush(60);
    expect(shown.router.state.location.pathname).toBe('/account/hours');
  });

  it('the navigation: «إعدادات المواعيد» for the owner, «أوقات عملي» for the doctor', async () => {
    shown = await open(settingsApi('owner'), HOURS);
    const nav = textOf(must(shown.container.querySelector('nav[aria-label]')));
    expect(textOf(shown.container)).toContain('إعدادات المواعيد');
    expect(nav).not.toContain('أوقات عملي');
  });
});
