// Slice A-06-12: «صندوقي» as the owner approved `A06Drawer` (redrawn 2026-12-15; spec A-06
// criteria 22–24, 46; OD-196, OD-197, OD-220, OD-221; gaps 30, 31, 41; improvements 16, 17): no
// session and opening with the float from the last close, the open drawer blind (counts of sales
// and refunds, no amounts), expense, safe deposit and float adjustment, the blind count by amount
// or by notes, the result, awaiting approval, closed, and who has no drawer.
import { afterEach, describe, expect, it } from 'vitest';
import { chooseOption } from './a04-book-support.tsx';
import {
  awaiting,
  BLIND_MOVES,
  CATEGORIES,
  COUNTED,
  closed,
  DRAWER,
  FULL_MOVES,
  mine,
  SESSION_ID,
  STATIONERY,
  session,
} from './a06-drawer-support.ts';
import {
  at,
  billingApi,
  bodiesOf,
  buttonNamed,
  CASHIER,
  closePage,
  context,
  DOCTOR,
  hasButton,
  must,
  one,
  openPage,
  SHAHBA,
  sessionAs,
} from './a06-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(closePage);

function drawerApi(answer = mine(), role: 'receptionist' | 'owner' = 'receptionist') {
  const api = billingApi(role);
  api.answers['/api/billing/sessions/mine'] = () => json(200, answer);
  api.answers['/api/billing/context'] = (_b, url) =>
    json(
      200,
      context(url.searchParams.get('branchId') ?? SHAHBA, {
        expenseCategories: CATEGORIES,
        session: answer.session ? { id: answer.session.id, state: 'open' } : null,
      }),
    );
  return api;
}

const cards = (root: ParentNode) => [
  ...root.querySelectorAll<HTMLElement>('[data-slot="drawer-card"]'),
];
const dialog = () => one('[role="dialog"]');
/** What every cash write carries, so a retry is the same write (audit BIL-3). */
const COMMAND = { commandId: expect.any(String), deviceTime: expect.any(String) };
const rows = (root: ParentNode) => [
  ...root.querySelectorAll<HTMLElement>('[data-slot="drawer-moves"] tbody tr'),
];

describe('no session', () => {
  it('says so and opens one with a float per enabled currency from the last close', async () => {
    const api = drawerApi(
      mine({
        session: null,
        movements: [],
        lastClose: {
          sessionId: SESSION_ID,
          at: at('17:52', '2026-12-01'),
          counted: [
            { currency: 'SYP', minor: '500000' },
            { currency: 'USD', minor: '5000' },
          ],
        },
      }),
    );
    api.answers['/api/billing/sessions'] = () => json(201, session());
    const root = await openPage(api, DRAWER);
    expect(root.querySelector('h1')?.textContent).toBe('صندوقي');
    expect(root.textContent).toContain('لا صندوق مفتوح باسمك');
    await click(buttonNamed(root, 'فتح صندوقي'));
    const dlg = dialog();
    expect(field(dlg, 'ليرة سورية جديدة').value).toBe('5,000');
    expect(field(dlg, 'دولار أمريكي').value).toBe('50');
    expect(field(dlg, 'ليرة تركية').value).toBe('0');
    expect(dlg.textContent).toContain('ترك إغلاقك السابق 5,000.00 ل.س في الدرج.');
    await type(field(dlg, 'ليرة تركية'), '500');
    await click(buttonNamed(dlg, 'فتح الصندوق'));
    await flush(60);
    expect(bodiesOf(api, '/billing/sessions')).toEqual([
      {
        branchId: SHAHBA,
        float: [
          { currency: 'SYP', minor: '500000' },
          { currency: 'TRY', minor: '50000' },
          { currency: 'USD', minor: '5000' },
        ],
      },
    ]);
  });

  it('names a session left open on an earlier day (gap 41)', async () => {
    const api = drawerApi(mine({ session: null, movements: [] }));
    api.answers['/api/billing/sessions'] = () =>
      errorAnswer(409, 'previous_not_closed', { sessionId: SESSION_ID });
    const root = await openPage(api, DRAWER);
    await click(buttonNamed(root, 'فتح صندوقي'));
    await click(buttonNamed(dialog(), 'فتح الصندوق'));
    await flush(60);
    expect(one('[data-kind="previous_not_closed"]').textContent).toContain(
      'صندوقك من يوم سابق لم يُغلق',
    );
  });
});

describe('open, blind before the count (OD-197)', () => {
  it('shows counts of sales and refunds per currency and the amounts the cashier entered', async () => {
    const root = await openPage(drawerApi(), DRAWER);
    const [syp, tryCard, usd] = cards(root);
    expect(syp?.textContent).toContain('ليرة سورية جديدة');
    expect(syp?.textContent).toContain('9 مبيعات · 1 استرداد');
    expect(syp?.textContent).toContain('الافتتاحي5,000.00');
    expect(syp?.textContent).toContain('مصروف1,500.00');
    expect(syp?.textContent).toContain('إلى الخزنة10,000.00');
    expect(syp?.textContent).toContain('تعديل الافتتاحي0.00');
    expect(tryCard?.textContent).toContain('3 مبيعات · لا استرداد');
    expect(usd?.textContent).toContain('6 مبيعات · 1 استرداد');
    expect(root.textContent).not.toContain('المتوقع');
    expect(root.textContent).toContain(`${CASHIER} · فرع الشهباء · مفتوح منذ 08:32`);
  });

  it('lists the movements newest first, sale and refund amounts after the count', async () => {
    const root = await openPage(drawerApi(), DRAWER);
    const list = rows(root).map((r) => r.textContent);
    expect(list).toHaveLength(BLIND_MOVES.length);
    expect(list[0]).toContain('10:52');
    expect(list[0]).toContain('باقٍ');
    expect(list[0]).toContain('أُعطي 30.00 ل.س');
    expect(list[1]).toContain('بيع');
    expect(list[1]).toContain('يظهر بعد العدّ');
    expect(list[2]).toContain('استرداد');
    expect(list[2]).toContain('يظهر بعد العدّ');
    expect(list[3]).toContain('مصروف · قرطاسية');
    expect(list[3]).toContain('1,500.00 ل.س');
    expect(list[4]).toContain('إلى الخزنة');
  });

  it('records an expense with its currency, category and note, without a photo', async () => {
    const api = drawerApi();
    api.answers[`/api/billing/sessions/${SESSION_ID}/expenses`] = () =>
      json(201, { session: session(), movement: BLIND_MOVES[1] });
    const root = await openPage(api, DRAWER);
    await click(buttonNamed(root, 'مصروف'));
    const dlg = dialog();
    await type(field(dlg, 'المبلغ'), '1500');
    await chooseOption(dlg, 'الفئة', 'قرطاسية');
    await type(field(dlg, 'ملاحظة'), 'ورق طابعة');
    await click(buttonNamed(dlg, 'حفظ المصروف'));
    await flush(60);
    expect(bodiesOf(api, `/billing/sessions/${SESSION_ID}/expenses`)).toEqual([
      { ...COMMAND, currency: 'SYP', amount: '150000', categoryId: STATIONERY, note: 'ورق طابعة' },
    ]);
    expect(root.querySelector('[role="dialog"]')).toBeNull();
  });

  it('sends the same expense again after a lost answer, also from the dialog opened again', async () => {
    const api = drawerApi();
    let calls = 0;
    api.answers[`/api/billing/sessions/${SESSION_ID}/expenses`] = () => {
      calls += 1;
      return calls < 3
        ? new Response('', { status: 502 })
        : json(201, { session: session(), movement: BLIND_MOVES[1] });
    };
    const root = await openPage(api, DRAWER);
    await click(buttonNamed(root, 'مصروف'));
    await type(field(dialog(), 'المبلغ'), '1500');
    await chooseOption(dialog(), 'الفئة', 'قرطاسية');
    await click(buttonNamed(dialog(), 'حفظ المصروف'));
    await flush(60);
    expect(one('[data-kind="offline"]').textContent).toContain('لن يُسجَّل مرتين');
    expect(field(dialog(), 'المبلغ').disabled).toBe(true);
    await click(buttonNamed(dialog(), 'إعادة المحاولة'));
    await flush(60);
    await click(buttonNamed(dialog(), 'إلغاء'));
    await flush(60);
    await click(buttonNamed(root, 'مصروف'));
    expect(field(dialog(), 'المبلغ').value).toBe('1,500');
    await click(buttonNamed(dialog(), 'إعادة المحاولة'));
    await flush(60);
    expect(root.querySelector('[role="dialog"]')).toBeNull();
    const sent = bodiesOf(api, `/billing/sessions/${SESSION_ID}/expenses`);
    expect(sent).toHaveLength(3);
    expect(sent[1]).toEqual(sent[0]);
    expect(sent[2]).toEqual(sent[0]);
    // Answered: the next expense is another one.
    await click(buttonNamed(root, 'مصروف'));
    expect(field(dialog(), 'المبلغ').value).toBe('');
  });

  it('sends only the unanswered currencies of a safe deposit again, each as it was sent', async () => {
    const api = drawerApi();
    let calls = 0;
    api.answers[`/api/billing/sessions/${SESSION_ID}/safe-deposits`] = () => {
      calls += 1;
      return calls === 2 ? new Response('', { status: 502 }) : json(201, session());
    };
    const root = await openPage(api, DRAWER);
    await click(buttonNamed(root, 'إيداع في الخزنة'));
    await type(field(dialog(), 'ليرة سورية جديدة'), '10000');
    await type(field(dialog(), 'دولار أمريكي'), '200');
    await click(buttonNamed(dialog(), 'حفظ الإيداع'));
    await flush(60);
    await click(buttonNamed(dialog(), 'إعادة المحاولة'));
    await flush(60);
    const sent = bodiesOf(api, `/billing/sessions/${SESSION_ID}/safe-deposits`);
    expect(sent).toEqual([
      { ...COMMAND, currency: 'SYP', amount: '1000000' },
      { ...COMMAND, currency: 'USD', amount: '20000' },
      sent[1],
    ]);
    expect(root.querySelector('[role="dialog"]')).toBeNull();
  });

  it('says the drawer does not hold an expense, without the figure', async () => {
    const api = drawerApi();
    api.answers[`/api/billing/sessions/${SESSION_ID}/expenses`] = () =>
      errorAnswer(409, 'exceeds_drawer');
    const root = await openPage(api, DRAWER);
    await click(buttonNamed(root, 'مصروف'));
    await type(field(dialog(), 'المبلغ'), '900000');
    await chooseOption(dialog(), 'الفئة', 'ضيافة');
    await click(buttonNamed(dialog(), 'حفظ المصروف'));
    await flush(60);
    expect(one('[data-kind="exceeds_drawer"]').textContent).toBe('لا يكفي في الصندوق لهذا المبلغ.');
  });

  it('takes each currency typed to the safe, one request per currency', async () => {
    const api = drawerApi();
    api.answers[`/api/billing/sessions/${SESSION_ID}/safe-deposits`] = () => json(201, session());
    const root = await openPage(api, DRAWER);
    await click(buttonNamed(root, 'إيداع في الخزنة'));
    await type(field(dialog(), 'ليرة سورية جديدة'), '10000');
    await type(field(dialog(), 'دولار أمريكي'), '200');
    await click(buttonNamed(dialog(), 'حفظ الإيداع'));
    await flush(60);
    expect(bodiesOf(api, `/billing/sessions/${SESSION_ID}/safe-deposits`)).toEqual([
      { ...COMMAND, currency: 'SYP', amount: '1000000' },
      { ...COMMAND, currency: 'USD', amount: '20000' },
    ]);
  });

  it('after a refusal on the second currency, a resend carries only what was not saved', async () => {
    const api = drawerApi();
    let calls = 0;
    api.answers[`/api/billing/sessions/${SESSION_ID}/safe-deposits`] = () => {
      calls += 1;
      return calls === 2 ? errorAnswer(409, 'exceeds_drawer') : json(201, session());
    };
    const root = await openPage(api, DRAWER);
    await click(buttonNamed(root, 'إيداع في الخزنة'));
    await type(field(dialog(), 'ليرة سورية جديدة'), '10000');
    await type(field(dialog(), 'دولار أمريكي'), '200');
    await click(buttonNamed(dialog(), 'حفظ الإيداع'));
    await flush(60);
    expect(one('[data-kind="exceeds_drawer"]').textContent).toBe('لا يكفي في الصندوق لهذا المبلغ.');
    expect(field(dialog(), 'ليرة سورية جديدة').value).toBe('');
    await type(field(dialog(), 'دولار أمريكي'), '100');
    await click(buttonNamed(dialog(), 'حفظ الإيداع'));
    await flush(60);
    expect(bodiesOf(api, `/billing/sessions/${SESSION_ID}/safe-deposits`)).toEqual([
      { ...COMMAND, currency: 'SYP', amount: '1000000' },
      { ...COMMAND, currency: 'USD', amount: '20000' },
      { ...COMMAND, currency: 'USD', amount: '10000' },
    ]);
  });

  it('adjusts the float by adding or taking out, with a required reason (OD-221)', async () => {
    const api = drawerApi();
    api.answers[`/api/billing/sessions/${SESSION_ID}/float-adjustments`] = () =>
      json(201, session());
    const root = await openPage(api, DRAWER);
    await click(buttonNamed(root, 'تعديل الافتتاحي'));
    await chooseOption(dialog(), 'النوع', 'سحب من الدرج');
    await type(field(dialog(), 'المبلغ'), '2000');
    expect(buttonNamed(dialog(), 'حفظ التعديل').disabled).toBe(true);
    await type(field(dialog(), 'السبب'), 'فكّة إلى الخزنة');
    await click(buttonNamed(dialog(), 'حفظ التعديل'));
    await flush(60);
    expect(bodiesOf(api, `/billing/sessions/${SESSION_ID}/float-adjustments`)).toEqual([
      { ...COMMAND, currency: 'SYP', amount: '-200000', note: 'فكّة إلى الخزنة' },
    ]);
  });
});

describe('the blind count (criterion 24; improvement 16)', () => {
  it('counts any currency by notes, one currency at a time (criterion 46)', async () => {
    const api = drawerApi();
    api.answers[`/api/billing/sessions/${SESSION_ID}/count`] = () => json(200, awaiting());
    const root = await openPage(api, DRAWER);
    await click(buttonNamed(root, 'إغلاق الصندوق'));
    const choice = one('[role="radiogroup"][aria-label="عملة الفئات"]');
    const radio = (name: string) =>
      must(
        [...choice.querySelectorAll<HTMLElement>('[role="radio"]')].find(
          (r) => r.textContent === name,
        ),
      );
    expect(radio('ليرة سورية جديدة').getAttribute('aria-checked')).toBe('true');
    await click(radio('ليرة تركية'));
    await type(field(dialog(), 'فئة 200'), '4');
    await type(field(dialog(), 'فئة 50'), '3');
    expect(field(dialog(), 'ليرة تركية').value).toBe('950');
    await type(field(dialog(), 'ليرة سورية جديدة'), '0');
    await type(field(dialog(), 'دولار أمريكي'), '0');
    await click(buttonNamed(dialog(), 'حفظ العدّ'));
    await flush(60);
    const [body] = bodiesOf(api, `/billing/sessions/${SESSION_ID}/count`) as {
      counts: unknown[];
    }[];
    expect(must(body).counts).toEqual([
      { currency: 'SYP', amount: '0' },
      {
        currency: 'TRY',
        notes: [
          { note: '50', quantity: 3 },
          { note: '200', quantity: 4 },
        ],
      },
      { currency: 'USD', amount: '0' },
    ]);
  });

  it('counts by amount, or the pound by notes, and shows the result once saved', async () => {
    const api = drawerApi();
    api.answers[`/api/billing/sessions/${SESSION_ID}/count`] = () => json(200, awaiting());
    const root = await openPage(api, DRAWER);
    await click(buttonNamed(root, 'إغلاق الصندوق'));
    const dlg = dialog();
    expect(dlg.textContent).toContain('لا يظهر المتوقع ولا الفرق حتى تحفظ العدّ');
    await type(field(dlg, 'فئة 500'), '13');
    await type(field(dlg, 'فئة 200'), '2');
    await type(field(dlg, 'فئة 10'), '3');
    expect(field(dlg, 'ليرة سورية جديدة').value).toBe('6,930');
    await type(field(dlg, 'ليرة تركية'), '2180');
    await type(field(dlg, 'دولار أمريكي'), '70');
    await click(buttonNamed(dlg, 'حفظ العدّ'));
    await flush(60);
    const [body] = bodiesOf(api, `/billing/sessions/${SESSION_ID}/count`) as {
      commandId: string;
      counts: unknown[];
    }[];
    expect(must(body).commandId).toMatch(/^[0-9a-f-]{36}$/);
    expect(must(body).counts).toEqual([
      {
        currency: 'SYP',
        notes: [
          { note: '10', quantity: 3 },
          { note: '200', quantity: 2 },
          { note: '500', quantity: 13 },
        ],
      },
      { currency: 'TRY', amount: '218000' },
      { currency: 'USD', amount: '7000' },
    ]);
    const result = dialog();
    expect(result.textContent).toContain('ليرة تركية');
    expect(result.textContent).toContain('ناقص 20.00 ل.ت');
    expect(result.textContent).toContain('فوق الحد');
    expect(result.textContent).toContain('مطابق');
    expect(result.textContent).toContain('أُرسل الإغلاق لموافقة المحاسبة');
    expect(result.querySelector('textarea')).toBeNull();
    await click(buttonNamed(result, 'تمّ'));
    expect(root.querySelector('[role="dialog"]')).toBeNull();
  });

  it('keeps the same command after a lost answer and says the count is saved already', async () => {
    const api = drawerApi();
    let calls = 0;
    api.answers[`/api/billing/sessions/${SESSION_ID}/count`] = () => {
      calls += 1;
      return calls === 1 ? json(502, {}) : errorAnswer(409, 'already_counted');
    };
    const root = await openPage(api, DRAWER);
    await click(buttonNamed(root, 'إغلاق الصندوق'));
    for (const name of ['ليرة سورية جديدة', 'ليرة تركية', 'دولار أمريكي']) {
      await type(field(dialog(), name), '1');
    }
    await click(buttonNamed(dialog(), 'حفظ العدّ'));
    await flush(60);
    expect(one('[data-kind="offline"]')).toBeTruthy();
    await click(buttonNamed(dialog(), 'حفظ العدّ'));
    await flush(60);
    const ids = (
      bodiesOf(api, `/billing/sessions/${SESSION_ID}/count`) as { commandId: string }[]
    ).map((b) => b.commandId);
    expect(ids[0]).toBe(ids[1]);
    expect(one('[data-kind="already_counted"]').textContent).toContain('العدّ محفوظ');
  });
});

describe('after the count', () => {
  it('awaiting approval: the result per currency, no actions but printing the count', async () => {
    const root = await openPage(
      drawerApi(mine({ session: awaiting(), movements: FULL_MOVES })),
      DRAWER,
    );
    expect(root.textContent).toContain('بانتظار الموافقة');
    const [syp, tryCard] = cards(root);
    expect(syp?.textContent).toContain('ناقص 10.00 ل.س');
    expect(syp?.textContent).toContain('المعدود6,980.00');
    expect(syp?.textContent).toContain('المتوقع6,990.00');
    expect(tryCard?.textContent).toContain('فوق الحد');
    expect(hasButton(root, 'مصروف')).toBe(false);
    expect(hasButton(root, 'إغلاق الصندوق')).toBe(false);
    expect(rows(root)[1]?.textContent).toContain('قُبض 10.00 دولار');
    expect(rows(root)[2]?.textContent).toContain('أُعيد 730.00 ل.س');
  });

  it('closed: who approved, the Z report and a new drawer', async () => {
    const api = drawerApi(mine({ session: closed(), movements: FULL_MOVES }));
    api.answers['/api/billing/sessions'] = () => json(201, session({ id: SESSION_ID }));
    const root = await openPage(api, DRAWER);
    const subtitle = root.querySelector('h1')?.nextElementSibling?.textContent ?? '';
    expect(subtitle).toContain('08:32 حتى 17:52');
    expect(root.textContent).toContain('مغلق');
    expect(hasButton(root, 'طباعة تقرير Z')).toBe(true);
    expect(hasButton(root, 'تقرير Z بحجم A4')).toBe(true);
    await click(buttonNamed(root, 'فتح صندوق جديد'));
    expect(field(dialog(), 'ليرة سورية جديدة').value).toBe('6,980');
    expect(COUNTED[0]?.counted?.minor).toBe('698000');
  });
});

describe('who has no drawer', () => {
  it('a doctor without the cash key sees why', async () => {
    const api = billingApi('receptionist');
    api.session = {
      ...sessionAs('receptionist'),
      permissions: ['queue.view', 'billing.view'],
    };
    const root = await openPage(api, DRAWER);
    expect(root.textContent).toContain('الصندوق ليس من صلاحياتك');
    expect(api.requested.some((r) => r.startsWith('/api/billing/sessions/mine'))).toBe(false);
    expect(DOCTOR).toBeTruthy();
  });

  it('offers «صندوقي» as a tab of «الحسابات» to a cashier', async () => {
    const root = await openPage(drawerApi(), '/billing');
    expect([...root.querySelectorAll('[role="tab"]')].some((t) => t.textContent === 'صندوقي')).toBe(
      true,
    );
  });
});
