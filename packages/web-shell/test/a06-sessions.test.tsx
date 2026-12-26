// Slice A-06-12: «الصناديق» as the owner approved `A06Sessions` (spec A-06 criteria 24, 26, 46;
// gaps 40, 41; improvement 18; OD-220): the branch day per currency, never netted, the day's
// sessions with their state and result, the approval of a difference above the threshold (a note
// is required; approve or send back for a recount), a reminder for a session left open past its
// day, the branch switch, a support session that only reads, and who may not see the page.
import { afterEach, describe, expect, it } from 'vitest';
import { day, notClosed, SESSION_ID, SESSIONS } from './a06-drawer-support.ts';
import {
  AZAZ,
  billingApi,
  bodiesOf,
  buttonNamed,
  CASHIER,
  closePage,
  context,
  hasButton,
  must,
  OTHER_CASHIER,
  one,
  openPage,
  requestsTo,
  SHAHBA,
} from './a06-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(closePage);

type Role = 'accountant' | 'owner' | 'receptionist' | 'support';

function sessionsApi(answer = day(), role: Role = 'accountant') {
  const api = billingApi(role);
  api.answers['/api/billing/sessions'] = (_b, url) =>
    json(200, { ...answer, branchId: url.searchParams.get('branchId') ?? SHAHBA });
  return api;
}

const dayCards = (root: ParentNode) => [
  ...root.querySelectorAll<HTMLElement>('[data-slot="day-card"]'),
];
const list = (root: ParentNode) => one('[data-slot="record-list"]', root);
function rowOf(root: ParentNode, name: string): HTMLElement {
  const row = [...list(root).querySelectorAll<HTMLElement>('[data-slot="record-row"]')].find((r) =>
    r.textContent.includes(name),
  );
  return must(row, `row ${name}`);
}
const dialog = () => one('[role="dialog"]');

describe('the branch day', () => {
  it('reads the branch day and shows a card per currency, never netted (gap 40)', async () => {
    const api = sessionsApi();
    const root = await openPage(api, SESSIONS);
    expect(root.querySelector('h1')?.textContent).toBe('الصناديق');
    const [first] = requestsTo(api, '/billing/sessions');
    expect(first).toContain(`branchId=${SHAHBA}`);
    expect(first).toMatch(/date=\d{4}-\d{2}-\d{2}/);
    expect(root.textContent).toContain('إغلاق اليوم بكل عملة');
    expect(root.textContent).toContain('لا يُعوَّض فرق عملة بعملة أخرى');
    const [syp, tryCard, usd] = dayCards(root);
    expect(syp?.textContent).toContain('ليرة سورية جديدة');
    expect(syp?.textContent).toContain('ناقص 10.00 ل.س');
    expect(syp?.textContent).toContain('2 من 3 مغلقة');
    expect(syp?.textContent).toContain('المتوقع في المغلقة9,440.00');
    expect(syp?.textContent).toContain('المعدود9,430.00');
    expect(syp?.textContent).toContain('في الصناديق المفتوحة الآن4,210.00');
    expect(syp?.textContent).toContain('إلى الخزنة اليوم18,000.00');
    expect(tryCard?.textContent).toContain('ناقص 20.00 ل.ت');
    expect(tryCard?.textContent).toContain('فرق بانتظار الموافقة');
    expect(usd?.textContent).toContain('مطابق');
    expect(root.textContent).toContain('فروق التقريب اليوم: 18.65 ل.س لصالح العيادة ·');
    expect(root.textContent).toContain('4,452.50 ل.س خارج النقد');
  });

  it('lists the day’s sessions with their state, result or expected, and receipts', async () => {
    const root = await openPage(sessionsApi(), SESSIONS);
    expect(root.textContent).toContain('صناديق اليوم');
    const waiting = rowOf(root, CASHIER);
    expect(waiting.textContent).toContain('بانتظار الموافقة');
    expect(waiting.textContent).toContain('08:32 حتى 17:40');
    expect(waiting.textContent).toContain('ناقص 20.00 ل.ت');
    expect(waiting.textContent).toContain('23 إيصالًا');
    expect(hasButton(waiting, 'مراجعة وموافقة')).toBe(true);
    const open = rowOf(root, OTHER_CASHIER);
    expect(open.textContent).toContain('مفتوح');
    expect(open.textContent).toContain('منذ 13:00');
    expect(open.textContent).toContain('المتوقع الآن');
    expect(hasButton(open, 'التفاصيل')).toBe(true);
    const done = must(
      [...list(root).querySelectorAll<HTMLElement>('[data-slot="record-row"]')].at(-1),
    );
    expect(done.textContent).toContain('مغلق');
    expect(hasButton(done, 'تقرير Z')).toBe(true);
  });

  it('switches the branch and reads its day', async () => {
    const api = sessionsApi(day(), 'owner');
    const root = await openPage(api, SESSIONS);
    const azaz = must(
      [...root.querySelectorAll<HTMLElement>('[role="radio"]')].find(
        (r) => r.textContent.trim() === 'فرع اعزاز',
      ),
    );
    await click(azaz);
    await flush(60);
    expect(requestsTo(api, '/billing/sessions').some((r) => r.includes(`branchId=${AZAZ}`))).toBe(
      true,
    );
  });

  it('a count awaiting approval is not «كلها مغلقة» though every drawer is counted', async () => {
    const counted = day().day.map((c) => ({ ...c, closedCount: 3, sessionCount: 3 }));
    const root = await openPage(sessionsApi(day({ day: counted })), SESSIONS);
    const [syp, tryCard] = dayCards(root);
    expect(tryCard?.textContent).toContain('فرق بانتظار الموافقة');
    expect(syp?.textContent).toContain('كلها مغلقة');
  });

  it('says what the sync brought after a count, on the day’s card and on its session', async () => {
    const late = {
      taken: { currency: 'SYP' as const, minor: '150000' },
      given: { currency: 'SYP' as const, minor: '20000' },
    };
    const even = { currency: 'SYP' as const, minor: '0' };
    const [base] = day().sessions;
    const earlier = {
      ...must(base),
      branchDay: '2026-11-29',
      receiptCount: 0,
      perCurrency: must(base).perCurrency.map((c) => ({
        ...c,
        overThreshold: false,
        ...(c.currency === 'SYP' ? { difference: even, late } : {}),
      })),
    };
    const shown = day({
      roundingTotal: { currency: 'USD', minor: '-3' },
      day: day().day.map((c) =>
        c.currency === 'SYP' ? { ...c, late: { currency: 'SYP' as const, minor: '130000' } } : c,
      ),
      sessions: [earlier],
    });
    const root = await openPage(sessionsApi(shown), SESSIONS);
    const [syp, tryCard] = dayCards(root);
    expect(syp?.textContent).toContain('نقد متأخر، خارج العدّ1,300.00');
    // The minus on its number's left inside the Arabic line, as in the reports.
    expect(root.textContent).toContain('فروق التقريب اليوم: \u2066-0.03\u2069 دولار على العيادة ·');
    // Even, yet it waits: no difference is named, and only the currency the cash came in.
    expect(syp?.textContent).toContain('بانتظار الموافقة');
    expect(syp?.textContent).not.toContain('فرق بانتظار الموافقة');
    expect(tryCard?.textContent).not.toContain('بانتظار الموافقة');
    const row = rowOf(root, CASHIER);
    expect(row.textContent).toContain('نقد متأخر، خارج العدّ: قُبض 1,500.00 ل.س · أُعيد 200.00 ل.س');
    // «لا إيصالات» alone would deny the late one beside it.
    expect(row.textContent).toContain('لا إيصالات قبل العدّ');
    // An earlier day's drawer in today's list says its day.
    expect(row.textContent).toMatch(/29.*08:32 حتى 17:40/);
    await click(buttonNamed(row, 'مراجعة وموافقة'));
    expect(dialog().textContent).toContain('نقد متأخر، خارج العدّ: قُبض1,500.00');
    expect(dialog().textContent).toContain('نقد متأخر، خارج العدّ: أُعيد200.00');
    // What the approver can do about it.
    expect(dialog().querySelector('[data-kind="late"]')?.textContent).toContain(
      '«إعادة للعدّ» تُدخله في العدّ الجديد',
    );
  });

  it('says cash of the sync that the new count holds apart from what is outside it', async () => {
    const lateCounted = {
      taken: { currency: 'SYP' as const, minor: '150000' },
      given: { currency: 'SYP' as const, minor: '0' },
    };
    const even = { currency: 'SYP' as const, minor: '0' };
    const recounted = day({
      sessions: day().sessions.map((s) => ({
        ...s,
        perCurrency: s.perCurrency.map((c) => ({
          ...c,
          overThreshold: false,
          ...(c.currency === 'SYP' ? { difference: even, lateCounted } : {}),
        })),
      })),
    });
    const root = await openPage(sessionsApi(recounted), SESSIONS);
    expect(dayCards(root)[0]?.textContent).toContain('بانتظار الموافقة');
    const row = rowOf(root, CASHIER);
    expect(row.textContent).toContain('نقد متأخر، ضمن العدّ: قُبض 1,500.00 ل.س');
    expect(row.textContent).not.toContain('خارج العدّ');
  });

  it('says a day without sessions plainly', async () => {
    const root = await openPage(
      sessionsApi(day({ day: [], sessions: [], nonCash: { currency: 'SYP', minor: '0' } })),
      SESSIONS,
    );
    expect(dayCards(root)).toHaveLength(0);
    expect(root.textContent).toContain('لم يُفتح صندوق في هذا اليوم.');
    expect(root.textContent).toContain('لا صناديق في هذا اليوم');
  });

  it('shows an open session’s figures in its details', async () => {
    const root = await openPage(sessionsApi(), SESSIONS);
    await click(buttonNamed(rowOf(root, OTHER_CASHIER), 'التفاصيل'));
    const dlg = dialog();
    expect(dlg.textContent).toContain(OTHER_CASHIER);
    expect(dlg.textContent).toContain('المتوقع الآن');
    expect(dlg.textContent).toContain('6,990.00');
    expect(hasButton(dlg, 'موافقة وإغلاق')).toBe(false);
  });
});

describe('approval (criterion 24)', () => {
  it('approves with a required note, then reads the day again', async () => {
    const api = sessionsApi();
    let approved: unknown;
    api.answers[`/api/billing/sessions/${SESSION_ID}/approve`] = (body) => {
      approved = body;
      return json(200, day().sessions[0]);
    };
    const root = await openPage(api, SESSIONS);
    const reads = requestsTo(api, '/billing/sessions').length;
    await click(buttonNamed(rowOf(root, CASHIER), 'مراجعة وموافقة'));
    const dlg = dialog();
    expect(dlg.textContent).toContain(`موافقة على إغلاق صندوق ${CASHIER}`);
    expect(dlg.textContent).toContain('عُدّ 17:40');
    expect(dlg.querySelectorAll('[data-slot="drawer-card"]')).toHaveLength(3);
    expect(dlg.textContent).toContain('فوق الحد');
    expect(buttonNamed(dlg, 'موافقة وإغلاق').disabled).toBe(true);
    await type(field(dlg, 'ملاحظة الموافقة'), 'باقٍ أُعطي مرتين');
    await click(buttonNamed(dialog(), 'موافقة وإغلاق'));
    await flush(60);
    expect(approved).toEqual({ note: 'باقٍ أُعطي مرتين' });
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(requestsTo(api, '/billing/sessions').length).toBeGreaterThan(reads);
  });

  it('sends the session back for a recount with the note', async () => {
    const api = sessionsApi();
    api.answers[`/api/billing/sessions/${SESSION_ID}/recount`] = () => json(200, day().sessions[0]);
    const root = await openPage(api, SESSIONS);
    await click(buttonNamed(rowOf(root, CASHIER), 'مراجعة وموافقة'));
    await type(field(dialog(), 'ملاحظة الموافقة'), 'أعيدي عدّ الليرة التركية');
    await click(buttonNamed(dialog(), 'إعادة للعدّ'));
    await flush(60);
    expect(bodiesOf(api, `/billing/sessions/${SESSION_ID}/recount`)).toEqual([
      { note: 'أعيدي عدّ الليرة التركية' },
    ]);
  });

  it('offers no approval of the viewer’s own drawer', async () => {
    const api = sessionsApi();
    api.answers['/api/billing/context'] = (_b, url) =>
      json(
        200,
        context(url.searchParams.get('branchId') ?? SHAHBA, {
          session: { id: SESSION_ID, state: 'awaiting_approval' },
        }),
      );
    const root = await openPage(api, SESSIONS);
    expect(rowOf(root, CASHIER).textContent).toContain('بانتظار الموافقة');
    expect(hasButton(root, 'مراجعة وموافقة')).toBe(false);
    expect(rowOf(root, CASHIER).textContent).toContain('صندوقك يوافق عليه شخص آخر');
    // It is still theirs to read.
    await click(buttonNamed(rowOf(root, CASHIER), 'التفاصيل'));
    expect(dialog().textContent).toContain(CASHIER);
    expect(hasButton(dialog(), 'موافقة وإغلاق')).toBe(false);
  });

  it('says why the approver may not approve their own session', async () => {
    const api = sessionsApi();
    api.answers[`/api/billing/sessions/${SESSION_ID}/approve`] = () =>
      errorAnswer(403, 'own_session');
    const root = await openPage(api, SESSIONS);
    await click(buttonNamed(rowOf(root, CASHIER), 'مراجعة وموافقة'));
    await type(field(dialog(), 'ملاحظة الموافقة'), 'موافقة');
    await click(buttonNamed(dialog(), 'موافقة وإغلاق'));
    await flush(60);
    expect(one('[data-kind="own_session"]').textContent).toContain('صندوقك');
  });
});

describe('a session left open (gap 41)', () => {
  it('names it and reminds the cashier', async () => {
    const api = sessionsApi(day({ sessions: [notClosed(), ...day().sessions] }));
    api.answers[`/api/billing/sessions/${notClosed().id}/remind`] = () => json(202, null);
    const root = await openPage(api, SESSIONS);
    const warning = one('[data-kind="not-closed"]');
    expect(warning.textContent).toContain(OTHER_CASHIER);
    expect(warning.textContent).toContain('لم يُغلق');
    const row = rowOf(root, 'لم يُغلق');
    await click(buttonNamed(row, `تذكير ${OTHER_CASHIER}`));
    await flush(60);
    expect(api.requested).toContain(`/api/billing/sessions/${notClosed().id}/remind`);
    expect(root.textContent).toContain(`أُرسل التذكير إلى ${OTHER_CASHIER}.`);
  });
});

describe('who sees it', () => {
  it('a support session reads the day with no action', async () => {
    const root = await openPage(sessionsApi(day(), 'support'), SESSIONS);
    expect(root.textContent).toContain('جلسة دعم: قراءة فقط');
    expect(hasButton(root, 'مراجعة وموافقة')).toBe(false);
    expect(dayCards(root)).toHaveLength(3);
  });

  it('a receptionist is told the page is for accounts and the owner', async () => {
    const api = sessionsApi(day(), 'receptionist');
    const root = await openPage(api, SESSIONS);
    expect(root.textContent).toContain('الصناديق للمحاسبة والمالك');
    expect(requestsTo(api, '/billing/sessions')).toHaveLength(0);
  });

  it('offers a retry when the day cannot be read', async () => {
    const api = billingApi('accountant');
    api.answers['/api/billing/sessions'] = () => errorAnswer(500, 'internal');
    const root = await openPage(api, SESSIONS);
    expect(root.textContent).toContain('تعذّر تحميل الصناديق');
    expect(hasButton(root, 'إعادة المحاولة')).toBe(true);
  });
});
